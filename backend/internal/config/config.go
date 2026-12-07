package config

import "os"

// Config holds runtime configuration for the Go Core server.
type Config struct {
	Port              string
	AppEnv            string
	CORSAllowedOrigin string
}

// Load reads configuration from environment variables with safe local defaults.
func Load() Config {
	return Config{
		Port:              getEnv("PORT", "8080"),
		AppEnv:            getEnv("APP_ENV", "local"),
		CORSAllowedOrigin: getEnv("CORS_ALLOWED_ORIGIN", "http://hub.localhost"),
	}
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
