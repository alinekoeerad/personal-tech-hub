"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bell, ExternalLink, Send } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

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

export default function AdminMonitoringPage() {
  const router = useRouter();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [tgConfigured, setTgConfigured] = useState(false);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  async function refreshOverview() {
    try {
      const ovRes = await apiFetch<{ overview: Overview; telegram_configured: boolean }>(
        "/api/v1/admin/monitoring/overview"
      );
      setOverview(ovRes.overview);
      setTgConfigured(ovRes.telegram_configured);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
      }
    }
  }

  async function loadAll() {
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
      setError("Failed to load monitoring data");
    }
  }

  useEffect(() => {
    loadAll();
    const id = setInterval(refreshOverview, 3000);
    return () => clearInterval(id);
  }, []);

  async function sendTelegramTest() {
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch("/api/v1/admin/monitoring/telegram/test", { method: "POST" });
      setStatusMsg("Test health report sent to Telegram!");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send Telegram test");
    }
  }

  async function toggleRule(rule: AlertRule) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/monitoring/rules/${rule.metric_name}`, {
        method: "PATCH",
        body: JSON.stringify({ is_enabled: !rule.is_enabled }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update rule");
    }
  }

  async function updateThreshold(rule: AlertRule, value: number) {
    if (Number.isNaN(value)) return;
    await apiFetch(`/api/v1/admin/monitoring/rules/${rule.metric_name}`, {
      method: "PATCH",
      body: JSON.stringify({ threshold_value: value }),
    });
    await loadAll();
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin</span>
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-primary">Monitoring &amp; Telegram Alerts</h1>
            <p className="text-xs text-muted">
              Prometheus + Node Exporter + cAdvisor + 30-minute Telegram Health Reports.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[11px] text-healthy">
            <span className="h-2 w-2 animate-pulse rounded-full bg-healthy" />
            LIVE (3s){lastUpdated ? ` · ${lastUpdated}` : ""}
          </span>
          {overview?.grafana_url && (
            <a
              href={overview.grafana_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-primary hover:bg-elevated"
            >
              <ExternalLink className="h-3.5 w-3.5 text-accent" />
              <span>Open Grafana</span>
            </a>
          )}
          <button
            type="button"
            onClick={sendTelegramTest}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send Test Telegram Report</span>
          </button>
        </div>
      </header>

      {statusMsg && (
        <div className="mb-6 rounded-lg border border-healthy/40 bg-healthy/10 px-4 py-2.5 text-xs text-healthy">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="mb-6 rounded-lg border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
          {error}
        </div>
      )}

      {!tgConfigured && (
        <div className="mb-6 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
          Telegram Bot is currently in standby. Set <code className="font-mono">TELEGRAM_BOT_TOKEN</code>{" "}
          and <code className="font-mono">TELEGRAM_ADMIN_CHAT_ID</code> in <code className="font-mono">.env</code>{" "}
          to enable 30-minute reports and instant alerts.
        </div>
      )}

      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">CPU Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {overview ? `${overview.cpu_percent}%` : "--"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">RAM Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {overview ? `${overview.ram_percent}%` : "--"}
          </p>
          <p className="mt-1 font-mono text-xs text-muted">
            {overview ? `${overview.ram_used_gb} / ${overview.ram_total_gb} GB` : ""}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Disk Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {overview ? `${overview.disk_percent}%` : "--"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted">Containers Running</p>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {overview ? `${overview.running_containers} / ${overview.total_containers}` : "--"}
          </p>
          <p className="mt-1 font-mono text-xs text-muted">
            {overview ? `Uptime: ${overview.uptime_hours}h` : ""}
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
          <Bell className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-medium text-primary">Alert Threshold Rules</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-elevated/60 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Metric</th>
              <th className="px-4 py-3 font-medium">Threshold</th>
              <th className="px-4 py-3 font-medium">Cooldown (min)</th>
              <th className="px-4 py-3 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rules.map((r) => (
              <tr key={r.metric_name} className="hover:bg-elevated/40">
                <td className="px-4 py-3 font-mono text-xs text-primary">{r.metric_name}</td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    defaultValue={r.threshold_value}
                    onBlur={(e) => updateThreshold(r, parseFloat(e.target.value))}
                    className="w-24 rounded border border-border bg-canvas px-2.5 py-1 font-mono text-xs text-primary focus:border-accent focus:outline-none"
                  />
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{r.cooldown_minutes}m</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleRule(r)}
                    className={`rounded border px-2.5 py-1 font-mono text-xs ${
                      r.is_enabled
                        ? "border-healthy/40 bg-healthy/10 text-healthy"
                        : "border-border bg-canvas text-muted"
                    }`}
                  >
                    {r.is_enabled ? "ENABLED" : "DISABLED"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
