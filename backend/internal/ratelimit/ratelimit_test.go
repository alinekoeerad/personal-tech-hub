package ratelimit

import (
	"testing"
	"time"
)

func TestLimiterAllowsUpToLimitThenBlocks(t *testing.T) {
	lim := New(3, time.Minute)

	for i := 0; i < 3; i++ {
		ok, _ := lim.Allow("192.168.1.10")
		if !ok {
			t.Fatalf("expected request %d to be allowed", i+1)
		}
	}

	ok, retryAfter := lim.Allow("192.168.1.10")
	if ok {
		t.Fatal("expected 4th request to be blocked")
	}
	if retryAfter < 1 {
		t.Fatalf("expected positive retryAfter, got %d", retryAfter)
	}

	// Independent IP should still be allowed.
	okOther, _ := lim.Allow("192.168.1.11")
	if !okOther {
		t.Fatal("expected separate IP to be allowed")
	}
}
