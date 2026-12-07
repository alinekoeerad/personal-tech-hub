"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Activity, Bell, ExternalLink, Send } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { Sparkline } from "@/components/ui/Sparkline";
import { StatusPill } from "@/components/ui/StatusPill";
import { TelemetryChart, TelemetryPoint } from "@/components/ui/TelemetryChart";
import { useToast } from "@/components/ui/ToastProvider";

interface Overview {
  cpu_percent: number;
  ram_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
  disk_percent: number;
  uptime_hours: number;
  running_containers: number;
  total_containers: number;
  grafana_url: string;
}

interface AlertRule {
  metric_name: string;
  threshold_value: number;
  is_enabled: boolean;
  cooldown_minutes: number;
}

const ranges = ["15m", "1h", "6h", "24h"] as const;
type TimeRange = (typeof ranges)[number];

export default function AdminMonitoringPage() {
  const router = useRouter();
  const toast = useToast();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [tgConfigured, setTgConfigured] = useState(false);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [range, setRange] = useState<TimeRange>("15m");
  const [history, setHistory] = useState<TelemetryPoint[]>([]);

  const loadHistory = useCallback(
    async (selectedRange: TimeRange) => {
      try {
        const res = await apiFetch<{ range: string; points: TelemetryPoint[] }>(
          `/api/v1/admin/monitoring/history?range=${selectedRange}`
        );
        setHistory(res.points || []);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          router.push("/login");
        }
      }
    },
    [router]
  );

  const refreshOverview = useCallback(async () => {
    try {
      const ovRes = await apiFetch<{ overview: Overview; telegram_configured: boolean }>(
        "/api/v1/admin/monitoring/overview"
      );
      setOverview(ovRes.overview);
      setTgConfigured(ovRes.telegram_configured);
      setLastUpdated(new Date().toLocaleTimeString());

      const nowTs = Math.floor(Date.now() / 1000);
      setHistory((prev) => {
        const nextPoint: TelemetryPoint = {
          ts: nowTs,
          cpu: ovRes.overview.cpu_percent,
          ram: ovRes.overview.ram_percent,
          disk: ovRes.overview.disk_percent,
        };
        if (prev.length === 0) return [nextPoint];
        const lastTs = prev[prev.length - 1].ts;
        if (nowTs - lastTs < 2) return prev;
        return [...prev.slice(-180), nextPoint];
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
      }
    }
  }, [router]);

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, rulesRes] = await Promise.all([
        apiFetch<{ overview: Overview; telegram_configured: boolean }>(
          "/api/v1/admin/monitoring/overview"
        ),
        apiFetch<{ rules: AlertRule[] }>("/api/v1/admin/monitoring/rules"),
      ]);
      setOverview(ovRes.overview);
      setTgConfigured(ovRes.telegram_configured);
      setRules(rulesRes.rules);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
        return;
      }
      toast.error("Failed to load monitoring data");
    }
  }, [router, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadHistory(range);
  }, [range, loadHistory]);

  useEffect(() => {
    const id = setInterval(refreshOverview, 3000);
    return () => clearInterval(id);
  }, [refreshOverview]);

  async function sendTelegramTest() {
    try {
      await apiFetch("/api/v1/admin/monitoring/telegram/test", { method: "POST" });
      toast.success("Test health report sent to Telegram.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to send Telegram test");
    }
  }

  async function toggleRule(rule: AlertRule) {
    try {
      await apiFetch(`/api/v1/admin/monitoring/rules/${rule.metric_name}`, {
        method: "PATCH",
        body: JSON.stringify({
          threshold_value: rule.threshold_value,
          is_enabled: !rule.is_enabled,
          cooldown_minutes: rule.cooldown_minutes,
        }),
      });
      await loadAll();
      toast.info(`Alert rule ${rule.metric_name} ${!rule.is_enabled ? "enabled" : "disabled"}.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update rule");
    }
  }

  const cpuHist = history.slice(-20).map((p) => p.cpu);
  const ramHist = history.slice(-20).map((p) => p.ram);
  const diskHist = history.slice(-20).map((p) => p.disk);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">
            Monitoring &amp; Telegram Alerts
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Prometheus live telemetry (auto-refreshes every 3s), historical time-series charts, and
            alert thresholds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastUpdated && (
            <span className="font-mono text-[11px] text-muted tabular-nums">
              Updated {lastUpdated}
            </span>
          )}
          <StatusPill label="LIVE · 3s" variant="healthy" pulse />
          {overview?.grafana_url && (
            <a
              href={overview.grafana_url}
              target="_blank"
              rel="noreferrer"
              className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-primary hover:bg-white/[0.08]"
            >
              <span>Open Grafana</span>
              <ExternalLink className="h-3.5 w-3.5 text-accent" />
            </a>
          )}
          <button
            type="button"
            onClick={sendTelegramTest}
            disabled={!tgConfigured}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{tgConfigured ? "Send Test Report" : "Telegram Not Set"}</span>
          </button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-muted">CPU Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
            {overview ? `${overview.cpu_percent}%` : "--%"}
          </p>
          <div className="mt-3">
            <Sparkline data={cpuHist} value={overview?.cpu_percent} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-muted">Memory</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
            {overview ? `${overview.ram_percent}%` : "--%"}
          </p>
          <div className="mt-3">
            <Sparkline data={ramHist} value={overview?.ram_percent} />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-muted tabular-nums">
            {overview ? `${overview.ram_used_gb} / ${overview.ram_total_gb} GB` : "Loading..."}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-muted">Disk Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
            {overview ? `${overview.disk_percent}%` : "--%"}
          </p>
          <div className="mt-3">
            <Sparkline data={diskHist} value={overview?.disk_percent} />
          </div>
        </div>

        <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
          <p className="text-xs text-muted">Uptime &amp; Containers</p>
          <div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
              {overview ? `${overview.running_containers}/${overview.total_containers}` : "--"}
            </p>
            <p className="mt-2 font-mono text-xs text-muted tabular-nums">
              Host uptime: {overview ? `${overview.uptime_hours}h` : "--"}
            </p>
          </div>
        </div>
      </section>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Activity className="h-4 w-4 text-accent" />
            <div>
              <h3 className="text-sm font-semibold text-primary">
                Host Resource Utilization History
              </h3>
              <p className="text-[11px] text-muted">
                Prometheus time-series + live 3s telemetry stream
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-white/[0.07] bg-canvas/80 p-1">
            {ranges.map((r) => {
              const active = range === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`relative rounded-lg px-3 py-1 font-mono text-xs transition ${
                    active ? "text-primary" : "text-muted hover:text-primary"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mon-range-pill"
                      transition={{ type: "spring", duration: 0.28, bounce: 0 }}
                      className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.08]"
                    />
                  )}
                  <span className="relative z-10">{r}</span>
                </button>
              );
            })}
          </div>
        </div>

        <TelemetryChart points={history} />
      </section>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Bell className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-primary">Alert Rules</h3>
        </div>

        <div className="space-y-2.5">
          {rules.map((r) => (
            <div
              key={r.metric_name}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-3"
            >
              <div>
                <p className="font-mono text-xs font-semibold text-primary">{r.metric_name}</p>
                <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                  Threshold: {r.threshold_value} · Cooldown: {r.cooldown_minutes}m
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleRule(r)}
                className={`btn-press rounded-full border px-3.5 py-1 font-mono text-xs font-medium transition ${
                  r.is_enabled
                    ? "border-healthy/30 bg-healthy/10 text-healthy hover:bg-healthy/20"
                    : "border-white/10 bg-white/[0.04] text-muted hover:text-primary"
                }`}
              >
                {r.is_enabled ? "Enabled" : "Disabled"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
