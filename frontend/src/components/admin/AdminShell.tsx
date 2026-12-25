"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  Command,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  ScrollText,
  Server,
  Settings,
  Users,
  X,
} from "lucide-react";
import { apiFetch, AuthUser } from "@/lib/api";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { CommandPalette } from "@/components/ui/CommandPalette";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

const navGroups: { group: string; items: NavItem[] }[] = [
  {
    group: "Operations",
    items: [
      { label: "Overview", href: "/admin", icon: LayoutDashboard, matchExact: true },
      { label: "Services", href: "/admin/services", icon: Server },
      { label: "Monitoring", href: "/admin/monitoring", icon: Activity },
    ],
  },
  {
    group: "Access & Assets",
    items: [
      { label: "File Server", href: "/admin/files", icon: FolderOpen },
      { label: "Users & Passes", href: "/admin/users", icon: Users },
      { label: "Access Requests", href: "/admin/requests", icon: Inbox },
    ],
  },
  {
    group: "Portfolio & Content",
    items: [
      { label: "Content CMS", href: "/admin/content", icon: FileText },
      { label: "Appearance & Theme", href: "/admin/content?tab=appearance", icon: Palette },
      { label: "Resume Builder", href: "/admin/resume", icon: FileSpreadsheet },
    ],
  },
  {
    group: "System",
    items: [
      { label: "Audit Logs", href: "/admin/audit", icon: ScrollText },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/admin") return "Command Center";
  if (pathname.startsWith("/admin/services/")) return "Service Workspace";
  if (pathname.startsWith("/admin/services")) return "Services Registry";
  if (pathname.startsWith("/admin/monitoring")) return "Monitoring & Alerts";
  if (pathname.startsWith("/admin/files")) return "S3 File Server";
  if (pathname.startsWith("/admin/requests")) return "Access Requests";
  if (pathname.startsWith("/admin/users")) return "Users & Recruiter Passes";
  if (pathname.startsWith("/admin/content")) return "Portfolio Content CMS";
  if (pathname.startsWith("/admin/resume")) return "Resume Builder";
  if (pathname.startsWith("/admin/audit")) return "Security Audit Logs";
  if (pathname.startsWith("/admin/settings")) return "System Settings";
  return "Admin";
}

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get("tab");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch<{ user: AuthUser }>("/api/v1/auth/me")
      .then((res) => {
        if (!active) return;
        if (res.user.role !== "admin" || !res.user.totp_enabled) {
          router.replace("/login");
          return;
        }
        setUser(res.user);
        apiFetch<{ pending_count: number }>("/api/v1/admin/access-requests")
          .then((r) => {
            if (active) setPendingRequests(r.pending_count || 0);
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSignOut = useCallback(async () => {
    await apiFetch("/api/v1/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  }, [router]);

  const pageTitle = useMemo(() => getPageTitle(pathname), [pathname]);

  const isActive = (item: NavItem) => {
    if (item.href === "/admin/content?tab=appearance") {
      return pathname === "/admin/content" && activeTab === "appearance";
    }
    if (item.href === "/admin/content") {
      return pathname === "/admin/content" && activeTab !== "appearance";
    }
    return item.matchExact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2 pt-1">
          <Link href="/admin" className="flex items-center gap-2.5">
            <BrandLogo className="h-8 w-8 shrink-0" />
            <div>
              <p className="text-xs font-semibold tracking-tight text-primary">Personal Tech Hub</p>
              <p className="font-mono text-[10px] text-muted">Control Plane</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-muted hover:text-primary md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-5">
          {navGroups.map((group) => (
            <div key={group.group}>
              <p className="mb-1.5 px-2.5 font-mono text-[10px] uppercase tracking-wider text-muted/70">
                {group.group}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                        active ? "text-primary" : "text-muted hover:text-primary"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="admin-nav-pill"
                          transition={{ type: "spring", duration: 0.32, bounce: 0 }}
                          className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                        />
                      )}
                      <Icon className={`relative z-10 h-4 w-4 ${active ? "text-accent" : ""}`} />
                      <span className="relative z-10 flex-1">{item.label}</span>
                      {item.href === "/admin/requests" && pendingRequests > 0 && (
                        <span className="relative z-10 rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                          {pendingRequests}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        {user && (
          <div className="rounded-xl border border-border bg-canvas px-3 py-2">
            <p className="truncate text-xs font-medium text-primary">{user.email}</p>
            <p className="font-mono text-[10px] text-healthy">2FA Verified</p>
          </div>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="btn-press flex w-full items-center gap-2 rounded-xl border border-border bg-canvas px-3 py-2 text-xs text-muted hover:bg-elevated hover:text-primary"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-xs text-muted">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
          <span className="font-mono">Verifying session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-canvas text-primary">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-surface md:block">
        {sidebarContent}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
              className="glass-panel fixed inset-y-0 left-0 z-50 w-64"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-canvas px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-border bg-surface p-1.5 text-muted hover:text-primary md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="hidden font-mono text-muted sm:inline">admin</span>
              <span className="hidden text-muted/50 sm:inline">/</span>
              <h1 className="text-sm font-semibold tracking-tight text-primary">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:border-accent/40 hover:text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5 text-accent" />
              <span className="hidden sm:inline">View Live Site</span>
            </a>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="btn-press inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:border-white/20 hover:text-primary"
            >
              <Command className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Jump</span>
              <kbd className="rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <AdminShellInner>{children}</AdminShellInner>
    </Suspense>
  );
}
