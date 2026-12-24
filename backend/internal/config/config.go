package config

import (
	"os"
	"strconv"
)

// Config holds runtime configuration for the Go Core server.
type Config struct {
	Port                 string
	AppEnv               string
	CORSAllowedOrigin    string
	DatabaseURL          string
	RedisAddr            string
	RedisPassword        string
	SecretsEncryptionKey string
	InternalSharedSecret string
	SessionTTLHours      int
	InitialAdminEmail    string
	InitialAdminPassword string
	S3Endpoint           string
	S3AccessKey          string
	S3SecretKey          string
	S3Bucket             string
	S3UseSSL             bool
	DockerProxyURL       string
	PrometheusURL        string
	GrafanaPublicURL     string
	TelegramBotToken        string
	TelegramAdminChatID     string
	TelegramRequestsChatID  string
	TelegramRequestsThreadID int
	GithubToken             string
	GeminiAPIKey            string
	GeminiModel             string

	OffsiteBackupEnabled   bool
	OffsiteBackupEndpoint  string
	OffsiteBackupBucket    string
	OffsiteBackupAccessKey string
	OffsiteBackupSecretKey string
	OffsiteBackupRegion    string
	OffsiteBackupUseSSL    bool
	OffsiteBackupPrefix    string
}

// Load reads configuration from environment variables with safe local defaults.
func Load() Config {
	ttlHours, err := strconv.Atoi(getEnv("SESSION_TTL_HOURS", "24"))
	if err != nil || ttlHours <= 0 {
		ttlHours = 24
	}

	requestsThreadID, err := strconv.Atoi(getEnv("TELEGRAM_REQUESTS_THREAD_ID", "0"))
	if err != nil || requestsThreadID < 0 {
		requestsThreadID = 0
	}

	return Config{
		Port:                 getEnv("PORT", "8080"),
		AppEnv:               getEnv("APP_ENV", "local"),
		CORSAllowedOrigin:    getEnv("CORS_ALLOWED_ORIGIN", "http://hub.localhost"),
		DatabaseURL:          getEnv("DATABASE_URL", "postgres://pth_user:change_me_postgres_password@postgres:5432/personal_tech_hub?sslmode=disable"),
		RedisAddr:            getEnv("REDIS_ADDR", "redis:6379"),
		RedisPassword:        getEnv("REDIS_PASSWORD", ""),
		SecretsEncryptionKey: getEnv("SECRETS_ENCRYPTION_KEY", "change_me_32_byte_base64_encryption_key"),
		InternalSharedSecret: getEnv("INTERNAL_SHARED_SECRET", "change_me_internal_shared_secret"),
		SessionTTLHours:      ttlHours,
		InitialAdminEmail:    getEnv("INITIAL_ADMIN_EMAIL", "admin@localhost"),
		InitialAdminPassword: getEnv("INITIAL_ADMIN_PASSWORD", "Admin1234!ChangeMe"),
		S3Endpoint:           getEnv("S3_ENDPOINT", "minio:9000"),
		S3AccessKey:          getEnv("S3_ACCESS_KEY", "pth_minio_admin"),
		S3SecretKey:          getEnv("S3_SECRET_KEY", "change_me_minio_password"),
		S3Bucket:             getEnv("S3_BUCKET", "pth-files"),
		S3UseSSL:             getEnv("S3_USE_SSL", "false") == "true",
		DockerProxyURL:       getEnv("DOCKER_PROXY_URL", "http://docker-socket-proxy:2375"),
		PrometheusURL:        getEnv("PROMETHEUS_URL", "http://prometheus:9090"),
		GrafanaPublicURL:     getEnv("GRAFANA_PUBLIC_URL", "http://grafana.localhost"),
		TelegramBotToken:         getEnv("TELEGRAM_BOT_TOKEN", ""),
		TelegramAdminChatID:      getEnv("TELEGRAM_ADMIN_CHAT_ID", ""),
		TelegramRequestsChatID:   getEnv("TELEGRAM_REQUESTS_CHAT_ID", ""),
		TelegramRequestsThreadID: requestsThreadID,
		GithubToken:              getEnv("GITHUB_TOKEN", ""),
		GeminiAPIKey:             getEnv("GEMINI_API_KEY", ""),
		GeminiModel:              getEnv("GEMINI_MODEL", "gemini-2.5-flash"),

		OffsiteBackupEnabled:   getEnv("OFFSITE_BACKUP_ENABLED", "false") == "true",
		OffsiteBackupEndpoint:  getEnv("OFFSITE_BACKUP_ENDPOINT", ""),
		OffsiteBackupBucket:    getEnv("OFFSITE_BACKUP_BUCKET", ""),
		OffsiteBackupAccessKey: getEnv("OFFSITE_BACKUP_ACCESS_KEY", ""),
		OffsiteBackupSecretKey: getEnv("OFFSITE_BACKUP_SECRET_KEY", ""),
		OffsiteBackupRegion:    getEnv("OFFSITE_BACKUP_REGION", "auto"),
		OffsiteBackupUseSSL:    getEnv("OFFSITE_BACKUP_USE_SSL", "true") != "false",
		OffsiteBackupPrefix:    getEnv("OFFSITE_BACKUP_PREFIX", "pth-backups"),
	}
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
