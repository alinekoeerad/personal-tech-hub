package quota

import (
	"bufio"
	"context"
	"fmt"
	"io"
	"net"
	"strconv"
	"strings"
	"sync"
	"time"
)

// TokenStore tracks daily LLM token usage with midnight UTC expiration.
type TokenStore interface {
	IncrDailyTokens(ctx context.Context, key string, delta int64, ttl time.Duration) (int64, error)
	GetDailyTokens(ctx context.Context, key string) (int64, error)
}

// DailyTokenKey builds the Redis/store key scoped to UTC date, service, and user.
func DailyTokenKey(now time.Time, serviceID, userID string) string {
	return fmt.Sprintf("pth:tokens:%s:%s:%s", now.UTC().Format("2006-01-02"), serviceID, userID)
}

// SecondsUntilMidnightUTC returns the remaining duration until 00:00:00 next UTC day.
func SecondsUntilMidnightUTC(now time.Time) time.Duration {
	u := now.UTC()
	nextMidnight := time.Date(u.Year(), u.Month(), u.Day()+1, 0, 0, 0, 0, time.UTC)
	d := nextMidnight.Sub(u)
	if d < time.Second {
		return time.Second
	}
	return d
}

// MemoryStore is a race-safe in-memory TokenStore for tests and fallback.
type MemoryStore struct {
	mu      sync.Mutex
	entries map[string]memEntry
}

type memEntry struct {
	val       int64
	expiresAt time.Time
}

// NewMemoryStore constructs an in-memory TokenStore.
func NewMemoryStore() *MemoryStore {
	return &MemoryStore{entries: make(map[string]memEntry)}
}

func (m *MemoryStore) IncrDailyTokens(_ context.Context, key string, delta int64, ttl time.Duration) (int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := time.Now().UTC()
	cur, ok := m.entries[key]
	if !ok || now.After(cur.expiresAt) {
		cur = memEntry{val: 0, expiresAt: now.Add(ttl)}
	}
	cur.val += delta
	if cur.expiresAt.IsZero() {
		cur.expiresAt = now.Add(ttl)
	}
	m.entries[key] = cur
	return cur.val, nil
}

func (m *MemoryStore) GetDailyTokens(_ context.Context, key string) (int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := time.Now().UTC()
	cur, ok := m.entries[key]
	if !ok || now.After(cur.expiresAt) {
		return 0, nil
	}
	return cur.val, nil
}

// RedisStore implements TokenStore over Redis RESP2 TCP protocol.
type RedisStore struct {
	addr     string
	password string
	timeout  time.Duration
}

// NewRedisStore constructs a RedisStore targeting addr with optional password.
func NewRedisStore(addr, password string) *RedisStore {
	return &RedisStore{
		addr:     addr,
		password: password,
		timeout:  3 * time.Second,
	}
}

func (r *RedisStore) IncrDailyTokens(ctx context.Context, key string, delta int64, ttl time.Duration) (int64, error) {
	conn, reader, err := r.dialAndAuth(ctx)
	if err != nil {
		return 0, err
	}
	defer func() { _ = conn.Close() }()

	if err := writeCommand(conn, "INCRBY", key, strconv.FormatInt(delta, 10)); err != nil {
		return 0, err
	}
	val, err := readIntReply(reader)
	if err != nil {
		return 0, err
	}

	secs := int64(ttl.Seconds())
	if secs < 1 {
		secs = 1
	}
	expireAt := time.Now().UTC().Add(time.Duration(secs) * time.Second).Unix()
	_ = writeCommand(conn, "EXPIREAT", key, strconv.FormatInt(expireAt, 10))
	_, _ = readIntReply(reader)
	return val, nil
}

func (r *RedisStore) GetDailyTokens(ctx context.Context, key string) (int64, error) {
	conn, reader, err := r.dialAndAuth(ctx)
	if err != nil {
		return 0, err
	}
	defer func() { _ = conn.Close() }()

	if err := writeCommand(conn, "GET", key); err != nil {
		return 0, err
	}
	s, isNil, err := readBulkStringReply(reader)
	if err != nil || isNil {
		return 0, err
	}
	n, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return 0, err
	}
	return n, nil
}

func (r *RedisStore) dialAndAuth(ctx context.Context) (net.Conn, *bufio.Reader, error) {
	dialer := net.Dialer{Timeout: r.timeout}
	conn, err := dialer.DialContext(ctx, "tcp", r.addr)
	if err != nil {
		return nil, nil, err
	}
	_ = conn.SetDeadline(time.Now().Add(r.timeout))
	reader := bufio.NewReader(conn)

	if r.password != "" {
		if err := writeCommand(conn, "AUTH", r.password); err != nil {
			_ = conn.Close()
			return nil, nil, err
		}
		if err := readSimpleOK(reader); err != nil {
			_ = conn.Close()
			return nil, nil, err
		}
	}
	return conn, reader, nil
}

func writeCommand(w io.Writer, args ...string) error {
	var sb strings.Builder
	sb.WriteString("*")
	sb.WriteString(strconv.Itoa(len(args)))
	sb.WriteString("\r\n")
	for _, a := range args {
		sb.WriteString("$")
		sb.WriteString(strconv.Itoa(len(a)))
		sb.WriteString("\r\n")
		sb.WriteString(a)
		sb.WriteString("\r\n")
	}
	_, err := io.WriteString(w, sb.String())
	return err
}

func readSimpleOK(r *bufio.Reader) error {
	line, err := r.ReadString('\n')
	if err != nil {
		return err
	}
	if strings.HasPrefix(line, "-") {
		return fmt.Errorf("redis error: %s", strings.TrimSpace(line[1:]))
	}
	return nil
}

func readIntReply(r *bufio.Reader) (int64, error) {
	line, err := r.ReadString('\n')
	if err != nil {
		return 0, err
	}
	line = strings.TrimSpace(line)
	if strings.HasPrefix(line, "-") {
		return 0, fmt.Errorf("redis error: %s", line[1:])
	}
	if !strings.HasPrefix(line, ":") {
		return 0, fmt.Errorf("unexpected redis integer reply: %q", line)
	}
	return strconv.ParseInt(line[1:], 10, 64)
}

func readBulkStringReply(r *bufio.Reader) (string, bool, error) {
	line, err := r.ReadString('\n')
	if err != nil {
		return "", false, err
	}
	line = strings.TrimSpace(line)
	if strings.HasPrefix(line, "-") {
		return "", false, fmt.Errorf("redis error: %s", line[1:])
	}
	if !strings.HasPrefix(line, "$") {
		return "", false, fmt.Errorf("unexpected redis bulk reply: %q", line)
	}
	length, err := strconv.Atoi(line[1:])
	if err != nil {
		return "", false, err
	}
	if length < 0 {
		return "", true, nil
	}
	buf := make([]byte, length+2)
	if _, err := io.ReadFull(r, buf); err != nil {
		return "", false, err
	}
	return string(buf[:length]), false, nil
}

// RPMTracker enforces per-subject requests-per-minute limits in ForwardAuth.
type RPMTracker struct {
	mu      sync.Mutex
	buckets map[string][]time.Time
}

// NewRPMTracker constructs a thread-safe RPMTracker.
func NewRPMTracker() *RPMTracker {
	return &RPMTracker{buckets: make(map[string][]time.Time)}
}

// Allow records a request and returns false if rpmLimit (> 0) is exceeded in the last 60s.
func (t *RPMTracker) Allow(key string, rpmLimit int) bool {
	if rpmLimit <= 0 {
		return true
	}
	t.mu.Lock()
	defer t.mu.Unlock()

	now := time.Now().UTC()
	cutoff := now.Add(-1 * time.Minute)
	existing := t.buckets[key]
	kept := existing[:0]
	for _, ts := range existing {
		if ts.After(cutoff) {
			kept = append(kept, ts)
		}
	}
	if len(kept) >= rpmLimit {
		t.buckets[key] = kept
		return false
	}
	kept = append(kept, now)
	t.buckets[key] = kept
	return true
}
