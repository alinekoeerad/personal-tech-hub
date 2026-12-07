package ratelimit

import (
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

type bucket struct {
	count   int
	resetAt time.Time
}

// Limiter enforces per-IP fixed-window request limits in memory.
type Limiter struct {
	mu     sync.Mutex
	limit  int
	window time.Duration
	peers  map[string]bucket
}

// New constructs a Limiter allowing limit requests per window per IP.
func New(limit int, window time.Duration) *Limiter {
	return &Limiter{
		limit:  limit,
		window: window,
		peers:  make(map[string]bucket),
	}
}

// Allow reports whether the given key is within the allowed quota, returning retry seconds if blocked.
func (l *Limiter) Allow(key string) (bool, int) {
	now := time.Now().UTC()

	l.mu.Lock()
	defer l.mu.Unlock()

	if len(l.peers) > 10000 {
		for k, b := range l.peers {
			if now.After(b.resetAt) {
				delete(l.peers, k)
			}
		}
	}

	b, ok := l.peers[key]
	if !ok || now.After(b.resetAt) {
		l.peers[key] = bucket{count: 1, resetAt: now.Add(l.window)}
		return true, 0
	}

	if b.count >= l.limit {
		retryAfter := int(b.resetAt.Sub(now).Seconds()) + 1
		if retryAfter < 1 {
			retryAfter = 1
		}
		return false, retryAfter
	}

	b.count++
	l.peers[key] = b
	return true, 0
}

// Middleware wraps an http.HandlerFunc with per-IP rate limiting.
func (l *Limiter) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := httpx.ClientIP(r)
		allowed, retryAfter := l.Allow(ip)
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(retryAfter))
			httpx.WriteError(w, http.StatusTooManyRequests, "too many attempts, please try again later")
			return
		}
		next(w, r)
	}
}
