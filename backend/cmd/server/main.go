package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/backup"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/db"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/dockerops"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/monitoring"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/server"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/storage"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/telegram"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(ctx, cfg.DatabaseURL, logger)
	if err != nil {
		logger.Error("postgres_connect_failed", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool, logger); err != nil {
		logger.Error("postgres_migrate_failed", "error", err)
		os.Exit(1)
	}

	if err := db.SeedInitialAdmin(ctx, pool, cfg, logger); err != nil {
		logger.Error("admin_seed_failed", "error", err)
		os.Exit(1)
	}

	storageClient, err := storage.New(ctx, cfg, logger)
	if err != nil {
		logger.Error("s3_connect_failed", "error", err)
		os.Exit(1)
	}

	dockerClient := dockerops.New(cfg.DockerProxyURL)
	monSvc := monitoring.NewService(pool, dockerClient, cfg, logger)
	tgBot := telegram.NewBot(pool, monSvc, cfg, logger)
	backupSvc := backup.NewService(pool, storageClient, cfg, tgBot.SendCriticalAlert, logger)

	go monSvc.StartCollector(ctx)
	go tgBot.StartScheduler(ctx)
	go audit.StartRetentionWorker(ctx, pool, logger)
	go backupSvc.StartDailyScheduler(ctx)

	srv := server.New(cfg, pool, storageClient, dockerClient, monSvc, tgBot, backupSvc, logger)
	httpServer := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		logger.Info("server_starting", "port", cfg.Port, "env", cfg.AppEnv)
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server_failed", "error", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	logger.Info("server_shutting_down")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		logger.Error("server_shutdown_error", "error", err)
	}
}
