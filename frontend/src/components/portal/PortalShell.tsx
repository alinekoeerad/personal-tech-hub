"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Cpu, FolderLock, LogOut, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { BrandLogo } from "@/components/ui/BrandLogo";

const portalTabs = [
  { label: "Apps", href: "/portal/apps", icon: Cpu },
  { label: "Files", href: "/portal/files", icon: FolderLock },
  { label: "Account", href: "/portal/account", icon: UserCheck },
];

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/portal/apps"
              className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-primary"
            >
              <BrandLogo className="h-7 w-7 shrink-0" />
              <span>Personal Tech Hub</span>
            </Link>

            <nav className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-surface/80 p-1">
              {portalTabs.map((tab) => {
                const Icon = tab.icon;
                const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active ? "text-primary" : "text-muted hover:text-primary"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="portal-tab-pill"
                        transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                        className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.08]"
                      />
                    )}
                    <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? "text-accent" : ""}`} />
                    <span className="relative z-10">{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
