"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiFetch, AuthUser } from "@/lib/api";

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

const navItems = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, active: true },
  { label: "Services", href: "/admin/services", icon: Server, active: false },
  { label: "File Server", href: "/admin/files", icon: FolderOpen, active: false },
  { label: "Users & Pass", href: "/admin/users", icon: Users, active: false },
  { label: "Monitoring", href: "/admin/monitoring", icon: Activity, active: false },
  { label: "Audit Logs", href: "/admin/audit", icon: ScrollText, active: false },
  { label: "Content CMS", href: "/admin/content", icon: FileText, active: false },
  { label: "Settings", href: "/admin/settings", icon: Settings, active: false },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [tgConfigured, setTgConfigured] = useState(false);
  const [services, setServices] = useState<ServiceSummary[]>([]);
  const [logs, setLogs] = useState<AuditSummary[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  async function refreshDashboard() {
    try {
      const [monRes, svcRes, audRes] = await Promise.all([
        apiFetch<{ overview: OverviewMetrics; telegram_configured: boolean }>(
          "/api/v1/admin/monitoring/overview"
        ),
        apiFetch<{ services: ServiceSummary[] }>("/api/v1/admin/services"),
        apiFetch<{ logs: AuditSummary[] }>("/api/v1/admin/audit?limit=5"),
      ]);
      setOverview(monRes.overview);
      setTgConfigured(monRes.telegram_configured);
      setServices(svcRes.services);
      setLogs(audRes.logs);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch {
      // Keep last known metrics on transient poll error.
    }
  }

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    apiFetch<{ user: AuthUser }>("/api/v1/auth/me")
      .then((res) => {
        if (res.user.role !== "admin" || !res.user.totp_enabled) {
          router.push("/login");
          return;
        }
        setUser(res.user);
        refreshDashboard();
        timer = setInterval(refreshDashboard, 3000);
      })
      .catch(() => router.push("/login"));
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [router]);

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-canvas text-primary">
      <aside className="hidden w-60 flex-col justify-between border-r border-border bg-surface p-4 md:flex">
        <div>
          <div className="mb-6 flex items-center gap-2 px-2">
            <ShieldCheck className="h-5 w-5 text-accent" />
            <span className="font-mono text-sm font-semibold">Personal Tech Hub</span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                    item.active
                      ? "bg-elevated font-medium text-primary"
                      : "text-muted hover:bg-elevated/60 hover:text-primary"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-muted hover:text-primary"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </aside>

      <main className="flex-1 p-6 lg:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="text-xl font-semibold">Command Center</h1>
            <p className="text-xs text-muted">
              {user ? `Signed in as ${user.email} (2FA Verified)` : "Verifying admin session..."}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {lastUpdated && (
              <span className="font-mono text-[11px] text-muted">Updated {lastUpdated}</span>
            )}
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-healthy">
              <span className="h-2 w-2 animate-pulse rounded-full bg-healthy" />
              {tgConfigured ? "LIVE · Telegram Active" : "LIVE (3s)"}
            </span>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted">CPU Usage</p>
            <p className="mt-2 font-mono text-2xl font-semibold">
              {overview ? `${overview.cpu_percent}%` : "--%"}
            </p>
            <p className="mt-1 text-xs text-muted">Prometheus Node Exporter</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted">Memory</p>
            <p className="mt-2 font-mono text-2xl font-semibold">
              {overview ? `${overview.ram_percent}%` : "--%"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {overview ? `${overview.ram_used_gb} / ${overview.ram_total_gb} GB` : "Loading..."}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted">Disk Usage</p>
            <p className="mt-2 font-mono text-2xl font-semibold">
              {overview ? `${overview.disk_percent}%` : "--%"}
            </p>
            <p className="mt-1 text-xs text-muted">Root Filesystem</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted">Containers</p>
            <p className="mt-2 font-mono text-2xl font-semibold">
              {overview ? `${overview.running_containers} / ${overview.total_containers}` : "--"}
            </p>
            <p className="mt-1 text-xs text-muted">Docker Socket Proxy</p>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium">Registered Services</h2>
              <Link href="/admin/services" className="font-mono text-xs text-accent hover:underline">
                Manage &rarr;
              </Link>
            </div>
            {services.length === 0 ? (
              <p className="text-xs text-muted">No services registered yet.</p>
            ) : (
              <div className="space-y-2.5">
                {services.slice(0, 5).map((s) => (
                  <Link
                    key={s.id}
                    href={`/admin/services/${s.id}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-canvas px-3.5 py-2.5 text-xs hover:bg-elevated"
                  >
                    <span className="font-medium text-primary">{s.name}</span>
                    <span
                      className={`font-mono ${
                        s.live_state === "running" ? "text-healthy" : "text-muted"
                      }`}
                    >
                      {s.maintenance_mode ? "PAUSED" : s.live_state}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium">Recent Audit Activity</h2>
              <Link href="/admin/audit" className="font-mono text-xs text-accent hover:underline">
                View All &rarr;
              </Link>
            </div>
            {logs.length === 0 ? (
              <p className="text-xs text-muted">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-canvas px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono text-info">{l.action}</span>
                      <span className="ml-2 text-muted">{l.actor_email || l.actor_type}</span>
                    </div>
                    <span className="font-mono text-[11px] text-muted">
                      {new Date(l.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
