//go:build linux

package monitoring

import (
	"os"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const maxReasonableMemBytes = 512 * 1024 * 1024 * 1024 // 512 GiB

func readUintFile(path string) (uint64, bool) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return 0, false
	}
	s := strings.TrimSpace(string(raw))
	if s == "" || s == "max" {
		return 0, false
	}
	v, err := strconv.ParseUint(s, 10, 64)
	if err != nil {
		return 0, false
	}
	return v, true
}

func readMemoryBytes() (used, total float64) {
	// cgroup v2
	if cur, okCur := readUintFile("/sys/fs/cgroup/memory.current"); okCur {
		if maxVal, okMax := readUintFile("/sys/fs/cgroup/memory.max"); okMax && maxVal > 0 && maxVal <= maxReasonableMemBytes {
			return float64(cur), float64(maxVal)
		}
	}

	// cgroup v1
	if cur, okCur := readUintFile("/sys/fs/cgroup/memory/memory.usage_in_bytes"); okCur {
		if maxVal, okMax := readUintFile("/sys/fs/cgroup/memory/memory.limit_in_bytes"); okMax && maxVal > 0 && maxVal <= maxReasonableMemBytes {
			return float64(cur), float64(maxVal)
		}
	}

	// Fallback to /proc/meminfo
	raw, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return 0, 0
	}
	var memTotalKB, memAvailKB float64
	for _, line := range strings.Split(string(raw), "\n") {
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		switch fields[0] {
		case "MemTotal:":
			if v, err := strconv.ParseFloat(fields[1], 64); err == nil {
				memTotalKB = v
			}
		case "MemAvailable:":
			if v, err := strconv.ParseFloat(fields[1], 64); err == nil {
				memAvailKB = v
			}
		}
	}
	if memTotalKB <= 0 {
		return 0, 0
	}
	totalBytes := memTotalKB * 1024
	usedBytes := (memTotalKB - memAvailKB) * 1024
	if usedBytes < 0 {
		usedBytes = 0
	}
	return usedBytes, totalBytes
}

func readDiskPercent() float64 {
	var st syscall.Statfs_t
	if err := syscall.Statfs("/data", &st); err != nil {
		if errRoot := syscall.Statfs("/", &st); errRoot != nil {
			return 0
		}
	}
	if st.Blocks == 0 {
		return 0
	}
	used := float64(st.Blocks - st.Bavail)
	return (used / float64(st.Blocks)) * 100
}

func readCPUTicks() (total, idle uint64, ok bool) {
	raw, err := os.ReadFile("/proc/stat")
	if err != nil {
		return 0, 0, false
	}
	for _, line := range strings.Split(string(raw), "\n") {
		if !strings.HasPrefix(line, "cpu ") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 5 {
			return 0, 0, false
		}
		for i := 1; i < len(fields); i++ {
			v, err := strconv.ParseUint(fields[i], 10, 64)
			if err != nil {
				continue
			}
			total += v
			if i == 4 || i == 5 { // idle + iowait
				idle += v
			}
		}
		return total, idle, total > 0
	}
	return 0, 0, false
}

func readUptimeHours(startedAt time.Time) float64 {
	return time.Since(startedAt).Hours()
}
