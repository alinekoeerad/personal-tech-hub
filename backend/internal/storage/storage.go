package storage

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
)

// Client wraps an S3-compatible object storage connection.
type Client struct {
	s3     *minio.Client
	bucket string
}

// New initializes the S3 client and ensures the target bucket exists.
func New(ctx context.Context, cfg config.Config, logger *slog.Logger) (*Client, error) {
	s3Client, err := minio.New(cfg.S3Endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(cfg.S3AccessKey, cfg.S3SecretKey, ""),
		Secure: cfg.S3UseSSL,
	})
	if err != nil {
		return nil, fmt.Errorf("create s3 client: %w", err)
	}

	c := &Client{s3: s3Client, bucket: cfg.S3Bucket}
	if err := c.ensureBucket(ctx, logger); err != nil {
		return nil, err
	}
	return c, nil
}

// NewOffsite initializes an external S3-compatible client (e.g., Cloudflare R2 or Backblaze B2) without creating buckets.
func NewOffsite(endpoint, accessKey, secretKey, bucket, region string, useSSL bool) (*Client, error) {
	if endpoint == "" || bucket == "" || accessKey == "" || secretKey == "" {
		return nil, fmt.Errorf("off-site S3 endpoint, bucket, access key, and secret key are required")
	}
	s3Client, err := minio.New(endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(accessKey, secretKey, ""),
		Secure: useSSL,
		Region: region,
	})
	if err != nil {
		return nil, fmt.Errorf("create off-site s3 client: %w", err)
	}
	return &Client{s3: s3Client, bucket: bucket}, nil
}

func (c *Client) ensureBucket(ctx context.Context, logger *slog.Logger) error {
	var lastErr error
	for attempt := 1; attempt <= 15; attempt++ {
		exists, err := c.s3.BucketExists(ctx, c.bucket)
		if err == nil {
			if !exists {
				if mkErr := c.s3.MakeBucket(ctx, c.bucket, minio.MakeBucketOptions{}); mkErr != nil {
					lastErr = mkErr
				} else {
					if logger != nil {
						logger.Info("s3_bucket_created", "bucket", c.bucket)
					}
					return nil
				}
			} else {
				if logger != nil {
					logger.Info("s3_bucket_ready", "bucket", c.bucket)
				}
				return nil
			}
		} else {
			lastErr = err
		}

		if logger != nil {
			logger.Warn("s3_waiting", "attempt", attempt, "error", lastErr)
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(2 * time.Second):
		}
	}
	return fmt.Errorf("ensure s3 bucket %s: %w", c.bucket, lastErr)
}

// PutObject streams an object directly to S3-compatible storage.
func (c *Client) PutObject(ctx context.Context, key string, reader io.Reader, size int64, contentType string) error {
	_, err := c.s3.PutObject(ctx, c.bucket, key, reader, size, minio.PutObjectOptions{
		ContentType: contentType,
	})
	return err
}

// GetObject opens a streaming reader for an object in S3-compatible storage.
func (c *Client) GetObject(ctx context.Context, key string) (io.ReadCloser, error) {
	return c.s3.GetObject(ctx, c.bucket, key, minio.GetObjectOptions{})
}

// GetSeekableObject opens a seekable S3 reader (supporting HTTP Range requests) and returns its last-modified time.
func (c *Client) GetSeekableObject(ctx context.Context, key string) (io.ReadSeekCloser, time.Time, error) {
	obj, err := c.s3.GetObject(ctx, c.bucket, key, minio.GetObjectOptions{})
	if err != nil {
		return nil, time.Time{}, err
	}
	info, err := obj.Stat()
	if err != nil {
		_ = obj.Close()
		return nil, time.Time{}, err
	}
	return obj, info.LastModified, nil
}

// DeleteObject removes an object from S3-compatible storage.
func (c *Client) DeleteObject(ctx context.Context, key string) error {
	return c.s3.RemoveObject(ctx, c.bucket, key, minio.RemoveObjectOptions{})
}
