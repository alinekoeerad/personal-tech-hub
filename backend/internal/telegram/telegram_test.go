package telegram

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/monitoring"
)

type memStatusStore struct {
	mu    sync.Mutex
	msgID int64
}

func (m *memStatusStore) GetStatusMessageID(_ context.Context) int64 {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.msgID
}

func (m *memStatusStore) SaveStatusMessageID(_ context.Context, messageID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.msgID = messageID
	return nil
}

func TestFormatHealthReport(t *testing.T) {
	snap := monitoring.Snapshot{
		CPUPercent:        18.5,
		RAMPercent:        42.0,
		RAMUsedGB:         3.36,
		RAMTotalGB:        8.00,
		DiskPercent:       31.2,
		UptimeHours:       12.5,
		RunningContainers: 11,
		TotalContainers:   11,
		CollectedAt:       "2026-12-07T19:00:00Z",
	}

	msg := FormatHealthReport(snap)
	for _, want := range []string{
		"🟢",
		"Personal Tech Hub — Live Status",
		"18.5%",
		"42.0%",
		"31.2%",
		"11 / 11 running",
		"▓",
		"░",
	} {
		if !strings.Contains(msg, want) {
			t.Fatalf("expected %q in report, got:\n%s", want, msg)
		}
	}

	alert := FormatAlert("cpu", 92.4, 85.0)
	for _, want := range []string{"🚨", "CPU", "92.4", "85.0"} {
		if !strings.Contains(alert, want) {
			t.Fatalf("expected %q in alert, got:\n%s", want, alert)
		}
	}
}

func TestUpsertLiveStatusMessage_SendPinThenEditAndRecover(t *testing.T) {
	var mu sync.Mutex
	var calls []string
	var nextID int64 = 100
	editNotFound := false

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()

		parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/"), "/")
		method := parts[len(parts)-1]
		calls = append(calls, method)

		w.Header().Set("Content-Type", "application/json")
		switch method {
		case "sendMessage":
			nextID++
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok":     true,
				"result": map[string]any{"message_id": nextID},
			})
		case "editMessageText":
			if editNotFound {
				w.WriteHeader(http.StatusBadRequest)
				_ = json.NewEncoder(w).Encode(map[string]any{
					"ok":          false,
					"description": "Bad Request: message to edit not found",
				})
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok":     true,
				"result": map[string]any{"message_id": nextID},
			})
		case "pinChatMessage":
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "result": true})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	store := &memStatusStore{}
	bot := NewBot(nil, nil, config.Config{
		TelegramBotToken:    "test-token",
		TelegramAdminChatID: "12345",
	}, nil)
	bot.apiBaseURL = srv.URL
	bot.statusStore = store

	snap := monitoring.Snapshot{
		CPUPercent:        12.0,
		RAMPercent:        35.0,
		RAMUsedGB:         2.8,
		RAMTotalGB:        8.0,
		DiskPercent:       20.0,
		UptimeHours:       5.0,
		RunningContainers: 11,
		TotalContainers:   11,
		CollectedAt:       "2026-12-11T08:00:00Z",
	}

	// 1st update: should sendMessage, pinChatMessage, and store message_id = 101.
	if err := bot.UpsertLiveStatusMessage(context.Background(), snap); err != nil {
		t.Fatalf("first upsert failed: %v", err)
	}
	if store.GetStatusMessageID(context.Background()) != 101 {
		t.Fatalf("expected stored message_id 101, got %d", store.GetStatusMessageID(context.Background()))
	}

	// 2nd update: should editMessageText in place without sending a new message.
	snap.CPUPercent = 22.5
	if err := bot.UpsertLiveStatusMessage(context.Background(), snap); err != nil {
		t.Fatalf("second upsert failed: %v", err)
	}

	// 3rd update with deleted message: edit returns 400 not found -> auto-recovers with sendMessage + pinChatMessage.
	mu.Lock()
	editNotFound = true
	mu.Unlock()
	if err := bot.UpsertLiveStatusMessage(context.Background(), snap); err != nil {
		t.Fatalf("recovery upsert failed: %v", err)
	}
	if store.GetStatusMessageID(context.Background()) != 102 {
		t.Fatalf("expected recovered message_id 102, got %d", store.GetStatusMessageID(context.Background()))
	}

	wantOrder := []string{"sendMessage", "pinChatMessage", "editMessageText", "editMessageText", "sendMessage", "pinChatMessage"}
	mu.Lock()
	defer mu.Unlock()
	if len(calls) != len(wantOrder) {
		t.Fatalf("expected calls %v, got %v", wantOrder, calls)
	}
	for i := range wantOrder {
		if calls[i] != wantOrder[i] {
			t.Fatalf("call %d: expected %s, got %s (all: %v)", i, wantOrder[i], calls[i], calls)
		}
	}
}

func TestFormatAndSendAccessRequest(t *testing.T) {
	formatted := FormatAccessRequest("DevTwitter AI", "Sara <Test>", "@sara_dev", "Want to test RAG & search")
	if !strings.Contains(formatted, "New Demo Access Request") {
		t.Fatalf("expected header in formatted message, got %s", formatted)
	}
	if !strings.Contains(formatted, "Sara &lt;Test&gt;") {
		t.Fatalf("expected HTML-escaped requester name, got %s", formatted)
	}

	var captured map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := json.NewDecoder(r.Body).Decode(&captured); err != nil {
			t.Fatalf("decode payload: %v", err)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true,"result":{"message_id":205}}`))
	}))
	defer srv.Close()

	bot := NewBot(nil, nil, config.Config{
		TelegramBotToken:         "test-token",
		TelegramAdminChatID:      "111111",
		TelegramRequestsChatID:   "-100999888",
		TelegramRequestsThreadID: 42,
	}, nil)
	bot.apiBaseURL = srv.URL

	if err := bot.SendAccessRequest(context.Background(), "Baba Khorram Honey Store", "Ali", "ali@example.com", "Admin demo"); err != nil {
		t.Fatalf("SendAccessRequest failed: %v", err)
	}

	if captured["chat_id"] != "-100999888" {
		t.Fatalf("expected requests chat_id -100999888, got %v", captured["chat_id"])
	}
	if captured["message_thread_id"] != float64(42) {
		t.Fatalf("expected message_thread_id 42, got %v", captured["message_thread_id"])
	}
}
