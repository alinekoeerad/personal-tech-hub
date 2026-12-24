"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  FileSpreadsheet,
  FolderKanban,
  HardDrive,
  MemoryStick,
  Palette,
  PenTool,
  Server,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Sparkline } from "@/components/ui/Sparkline";
import { StatusPill, stateToVariant } from "@/components/ui/StatusPill";

interface OverviewMetrics {
  cpu_percent: number;
  ram_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
  disk_percent: number;
  running_containers: number;
  total_containers: number;
}

interface ServiceSummary {
  id: string;
  name: string;
  live_state: string;
  maintenance_mode: boolean;
}

interface AuditSummary {
  id: number;
  actor_email: string;
  actor_type: string;
  action: string;
  created_at: string;
}

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [tgConfigured, setTgConfigured] = useState(false);
  const [services, setServices] = useState<ServiceSummary[]>([]);
  const [logs, setLogs] = useState<AuditSummary[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [cpuHist, setCpuHist] = useState<number[]>([]);
  const [ramHist, setRamHist] = useState<number[]>([]);
  const [diskHist, setDiskHist] = useState<number[]>([]);

  async function refreshDashboard() {
    try {
      const [monRes, svcRes, audRes] = await Promise.all([
        apiFetch<{ overview: OverviewMetrics; telegram_configured: boolean }>(
          "/api/v1/admin/monitoring/overview"
        ),
        apiFetch<{ services: ServiceSummary[] }>("/api/v1/admin/services"),
        apiFetch<{ logs: AuditSummary[] }>("/api/v1/admin/audit?limit=6"),
      ]);
      setOverview(monRes.overview);
      setTgConfigured(monRes.telegram_configured);
      setServices(svcRes.services);
      setLogs(audRes.logs);
      setLastUpdated(new Date().toLocaleTimeString());
      setCpuHist((prev) => [...prev.slice(-19), monRes.overview.cpu_percent]);
      setRamHist((prev) => [...prev.slice(-19), monRes.overview.ram_percent]);
      setDiskHist((prev) => [...prev.slice(-19), monRes.overview.disk_percent]);
    } catch {
      // Keep last known metrics on transient poll error.
    }
  }

  useEffect(() => {
    refreshDashboard();
    const timer = setInterval(refreshDashboard, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">System Telemetry</h2>
          <p className="mt-0.5 text-xs text-muted">
            Real-time host metrics, container states, and security audit stream.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="font-mono text-[11px] text-muted tabular-nums">
              Updated {lastUpdated}
            </span>
          )}
          <StatusPill
            label={tgConfigured ? "LIVE · Telegram Active" : "LIVE · 3s"}
            variant="healthy"
            pulse
          />
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/resume"
          className="admin-card group flex items-center gap-3 rounded-2xl p-4 transition hover:border-accent/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary group-hover:text-accent">
              Resume Builder
            </p>
            <p className="truncate text-xs text-muted">Build &amp; publish PDF</p>
          </div>
        </Link>

        <Link
          href="/admin/content?tab=appearance"
          className="admin-card group flex items-center gap-3 rounded-2xl p-4 transition hover:border-accent/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <Palette className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary group-hover:text-accent">
              Theme &amp; Palette
            </p>
            <p className="truncate text-xs text-muted">Colors &amp; brand logo</p>
          </div>
        </Link>

        <Link
          href="/admin/content?tab=garage"
          className="admin-card group flex items-center gap-3 rounded-2xl p-4 transition hover:border-accent/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <PenTool className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary group-hover:text-accent">
              Garage Posts
            </p>
            <p className="truncate text-xs text-muted">Write &amp; publish notes</p>
          </div>
        </Link>

        <Link
          href="/admin/content?tab=media"
          className="admin-card group flex items-center gap-3 rounded-2xl p-4 transition hover:border-accent/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <FolderKanban className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary group-hover:text-accent">
              Project Showcase
            </p>
            <p className="truncate text-xs text-muted">Case studies &amp; media</p>
          </div>
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="admin-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>CPU Usage</span>
            <Cpu className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
            {overview ? `${overview.cpu_percent}%` : "--%"}
          </p>
          <div className="mt-3">
            <Sparkline data={cpuHist} value={overview?.cpu_percent} />
          </div>
          <p className="mt-2 text-[11px] text-muted">Prometheus Node Exporter</p>
        </div>

        <div className="admin-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Memory</span>
            <MemoryStick className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
            {overview ? `${overview.ram_percent}%` : "--%"}
          </p>
          <div className="mt-3">
            <Sparkline data={ramHist} value={overview?.ram_percent} />
          </div>
          <p className="mt-2 font-mono text-[11px] text-muted tabular-nums">
            {overview ? `${overview.ram_used_gb} / ${overview.ram_total_gb} GB` : "Loading..."}
          </p>
        </div>

        <div className="admin-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Disk Usage</span>
            <HardDrive className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
            {overview ? `${overview.disk_percent}%` : "--%"}
          </p>
          <div className="mt-3">
            <Sparkline data={diskHist} value={overview?.disk_percent} />
          </div>
          <p className="mt-2 text-[11px] text-muted">Root Filesystem</p>
        </div>

        <div className="admin-card flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Containers</span>
            <Server className="h-4 w-4 text-accent" />
          </div>
          <div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-primary">
              {overview ? `${overview.running_containers} / ${overview.total_containers}` : "--"}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-healthy transition-all duration-300"
                style={{
                  width:
                    overview && overview.total_containers > 0
                      ? `${Math.round((overview.running_containers / overview.total_containers) * 100)}%`
                      : "0%",
                }}
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted">Docker Socket Proxy</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="admin-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-primary">Registered Services</h3>
            <Link
              href="/admin/services"
              className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
            >
              <span>Manage</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {services.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">No services registered yet.</p>
          ) : (
            <div className="space-y-2">
              {services.slice(0, 6).map((s) => (
                <Link
                  key={s.id}
                  href={`/admin/services/${s.id}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-2.5 text-xs transition hover:bg-elevated"
                >
                  <span className="font-medium text-primary">{s.name}</span>
                  <StatusPill
                    label={s.maintenance_mode ? "PAUSED" : s.live_state}
                    variant={stateToVariant(s.live_state, s.maintenance_mode)}
                  />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="admin-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-primary">Recent Audit Activity</h3>
            <Link
              href="/admin/audit"
              className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {logs.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="rounded border border-white/10 bg-surface px-1.5 py-0.5 font-mono text-[10px] text-info">
                      {l.action}
                    </span>
                    <span className="ml-2.5 text-muted">{l.actor_email || l.actor_type}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted tabular-nums">
                    {new Date(l.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
