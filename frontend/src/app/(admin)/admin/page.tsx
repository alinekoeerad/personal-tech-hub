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

const navItems = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, active: true },
  { label: "Services", href: "/admin/services", icon: Server, active: false },
  { label: "File Server", href: "/admin/files", icon: FolderOpen, active: false },
  { label: "Users & Pass", href: "/admin/users", icon: Users, active: false },
  { label: "Monitoring", href: "/admin", icon: Activity, active: false },
  { label: "Audit Logs", href: "/admin", icon: ScrollText, active: false },
  { label: "Content CMS", href: "/admin", icon: FileText, active: false },
  { label: "Settings", href: "/admin", icon: Settings, active: false },
];

const kpis = [
  { label: "CPU Usage", value: "--%", detail: "Prometheus pending Sprint 4" },
  { label: "Memory", value: "-- / 8 GB", detail: "cAdvisor ready" },
  { label: "Disk", value: "--%", detail: "Node Exporter ready" },
  { label: "Telegram Bot", value: "Standby", detail: "30m report in Sprint 4" },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/api/v1/auth/me")
      .then((res) => {
        if (res.user.role !== "admin" || !res.user.totp_enabled) {
          router.push("/login");
          return;
        }
        setUser(res.user);
      })
      .catch(() => router.push("/login"));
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
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-healthy">
            <span className="h-2 w-2 rounded-full bg-healthy" />
            Core Ready
          </span>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-border bg-surface p-4">
              <p className="text-xs text-muted">{kpi.label}</p>
              <p className="mt-2 font-mono text-2xl font-semibold">{kpi.value}</p>
              <p className="mt-1 text-xs text-muted">{kpi.detail}</p>
            </div>
          ))}
        </section>

        <section className="mt-6 rounded-xl border border-border bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium">Registered Services</h2>
            <span className="font-mono text-xs text-muted">Docker Socket Proxy</span>
          </div>
          <p className="text-sm text-muted">
            Service registry, Start/Stop/Restart controls, and live log streaming will be wired in
            Sprint 3.
          </p>
        </section>
      </main>
    </div>
  );
}
