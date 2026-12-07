package dockerops

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// ContainerInfo summarizes a Docker container returned by Docker Socket Proxy.
type ContainerInfo struct {
	ID     string   `json:"id"`
	Name   string   `json:"name"`
	Image  string   `json:"image"`
	State  string   `json:"state"`
	Status string   `json:"status"`
	Names  []string `json:"-"`
}

type rawContainer struct {
	ID     string   `json:"Id"`
	Names  []string `json:"Names"`
	Image  string   `json:"Image"`
	State  string   `json:"State"`
	Status string   `json:"Status"`
}

// Client communicates with Tecnativa Docker Socket Proxy over HTTP.
type Client struct {
	baseURL    string
	httpClient *http.Client
}

// New constructs a Docker Socket Proxy client.
func New(baseURL string) *Client {
	return &Client{
		baseURL: strings.TrimRight(baseURL, "/"),
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

var protectedCoreContainers = map[string]bool{
	"pth-backend":      true,
	"pth-postgres":     true,
	"pth-traefik":      true,
	"pth-docker-proxy": true,
}

// ListContainers returns all containers visible through Docker Socket Proxy.
func (c *Client) ListContainers(ctx context.Context) ([]ContainerInfo, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.baseURL+"/containers/json?all=1", nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("docker proxy returned status %d", resp.StatusCode)
	}

	var raw []rawContainer
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, err
	}

	out := make([]ContainerInfo, 0, len(raw))
	for _, rc := range raw {
		name := ""
		if len(rc.Names) > 0 {
			name = strings.TrimPrefix(rc.Names[0], "/")
		}
		shortID := rc.ID
		if len(shortID) > 12 {
			shortID = shortID[:12]
		}
		out = append(out, ContainerInfo{
			ID:     shortID,
			Name:   name,
			Image:  rc.Image,
			State:  rc.State,
			Status: rc.Status,
		})
	}
	return out, nil
}

// Action performs start, stop, or restart on a container via Docker Socket Proxy.
func (c *Client) Action(ctx context.Context, containerName, action string) error {
	cleanName := strings.TrimPrefix(strings.TrimSpace(containerName), "/")
	if cleanName == "" {
		return errors.New("container_name is empty")
	}

	switch action {
	case "start", "stop", "restart":
	default:
		return fmt.Errorf("unsupported action: %s", action)
	}

	if (action == "stop" || action == "restart") && protectedCoreContainers[cleanName] {
		return fmt.Errorf("cannot %s protected core container %q from panel", action, cleanName)
	}

	endpoint := fmt.Sprintf("%s/containers/%s/%s", c.baseURL, cleanName, action)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, nil)
	if err != nil {
		return err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode >= 400 && resp.StatusCode != http.StatusNotModified {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("docker action %s failed (%d): %s", action, resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return nil
}

// PullAndRestart pulls the container's configured image and restarts it (Admin Level 3 Redeploy).
func (c *Client) PullAndRestart(ctx context.Context, containerName string) (string, error) {
	cleanName := strings.TrimPrefix(strings.TrimSpace(containerName), "/")
	if cleanName == "" {
		return "", errors.New("container_name is empty")
	}
	if protectedCoreContainers[cleanName] {
		return "", fmt.Errorf("cannot redeploy protected core container %q from panel", cleanName)
	}

	containers, err := c.ListContainers(ctx)
	if err != nil {
		return "", err
	}
	var imageRef string
	for _, ct := range containers {
		if ct.Name == cleanName {
			imageRef = ct.Image
			break
		}
	}
	if imageRef == "" {
		return "", fmt.Errorf("container %q not found", cleanName)
	}

	pullURL := fmt.Sprintf("%s/images/create?fromImage=%s", c.baseURL, url.QueryEscape(imageRef))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, pullURL, nil)
	if err != nil {
		return "", err
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", err
	}
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 2<<20))
	_ = resp.Body.Close()

	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("image pull failed with status %d", resp.StatusCode)
	}
	if err := c.Action(ctx, cleanName, "restart"); err != nil {
		return "", err
	}
	return imageRef, nil
}

// Logs fetches recent container stdout/stderr lines and strips Docker's 8-byte stream framing.
func (c *Client) Logs(ctx context.Context, containerName string, tail int) ([]string, error) {
	cleanName := strings.TrimPrefix(strings.TrimSpace(containerName), "/")
	if cleanName == "" {
		return nil, errors.New("container_name is empty")
	}
	if tail <= 0 || tail > 500 {
		tail = 120
	}

	endpoint := fmt.Sprintf("%s/containers/%s/logs?stdout=1&stderr=1&timestamps=1&tail=%d", c.baseURL, cleanName, tail)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("docker logs returned status %d", resp.StatusCode)
	}

	raw, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return nil, err
	}

	cleaned := DemuxDockerLogs(raw)
	lines := strings.Split(strings.TrimRight(cleaned, "\r\n"), "\n")
	if len(lines) == 1 && lines[0] == "" {
		return []string{}, nil
	}
	return lines, nil
}

// DemuxDockerLogs strips 8-byte Docker multiplexed stream headers if present.
func DemuxDockerLogs(raw []byte) string {
	if len(raw) < 8 {
		return string(raw)
	}
	// Docker multiplexed frame: byte 0 is stream (1=stdout, 2=stderr), bytes 1..3 are 0, bytes 4..7 big-endian uint32 size.
	if (raw[0] != 1 && raw[0] != 2) || raw[1] != 0 || raw[2] != 0 || raw[3] != 0 {
		return string(raw)
	}

	var out strings.Builder
	pos := 0
	for pos+8 <= len(raw) {
		stream := raw[pos]
		if (stream != 1 && stream != 2) || raw[pos+1] != 0 || raw[pos+2] != 0 || raw[pos+3] != 0 {
			return string(raw)
		}
		frameLen := int(binary.BigEndian.Uint32(raw[pos+4 : pos+8]))
		pos += 8
		if frameLen < 0 || pos+frameLen > len(raw) {
			break
		}
		out.Write(raw[pos : pos+frameLen])
		pos += frameLen
	}
	return out.String()
}
