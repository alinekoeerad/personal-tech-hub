//go:build !linux

package monitoring

import "time"

func readMemoryBytes() (used, total float64) {
	return 0, 0
}

func readDiskPercent() float64 {
	return 0
}

func readCPUTicks() (total, idle uint64, ok bool) {
	return 0, 0, false
}

func readUptimeHours(startedAt time.Time) float64 {
	return time.Since(startedAt).Hours()
}
