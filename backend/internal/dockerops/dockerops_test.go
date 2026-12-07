package dockerops

import (
	"encoding/binary"
	"testing"
)

func TestDemuxDockerLogs(t *testing.T) {
	msg1 := []byte("2026-12-07T18:00:00Z INFO started\n")
	msg2 := []byte("2026-12-07T18:00:01Z WARN sample warning\n")

	var framed []byte
	for idx, msg := range [][]byte{msg1, msg2} {
		hdr := make([]byte, 8)
		hdr[0] = byte(idx + 1) // 1=stdout, 2=stderr
		binary.BigEndian.PutUint32(hdr[4:8], uint32(len(msg)))
		framed = append(framed, hdr...)
		framed = append(framed, msg...)
	}

	got := DemuxDockerLogs(framed)
	want := string(msg1) + string(msg2)
	if got != want {
		t.Fatalf("expected %q, got %q", want, got)
	}
}

func TestDemuxDockerLogsPlainText(t *testing.T) {
	plain := []byte("plain tty log line\n")
	if got := DemuxDockerLogs(plain); got != string(plain) {
		t.Fatalf("expected plain passthrough, got %q", got)
	}
}
