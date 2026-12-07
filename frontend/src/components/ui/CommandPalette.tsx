"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  FileText,
  FolderOpen,
  Globe,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Search,
  Server,
  Settings,
  Users,
} from "lucide-react";

interface PaletteItem {
  id: string;
  label: string;
  section: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
}

export function CommandPalette({ open, onClose, onSignOut }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const items: PaletteItem[] = useMemo(
    () => [
      {
        id: "overview",
        label: "Command Center Overview",
        section: "Navigate",
        keywords: "dashboard home metrics cpu ram",
        icon: LayoutDashboard,
        action: () => router.push("/admin"),
      },
      {
        id: "services",
        label: "Services & Docker Containers",
        section: "Navigate",
        keywords: "apps containers logs secrets quotas",
        icon: Server,
        action: () => router.push("/admin/services"),
      },
      {
        id: "monitoring",
        label: "Monitoring & Alert Rules",
        section: "Navigate",
        keywords: "prometheus grafana telegram alerts",
        icon: Activity,
        action: () => router.push("/admin/monitoring"),
      },
      {
        id: "files",
        label: "S3 File Server & ACL",
        section: "Navigate",
        keywords: "upload download files silo s3 acl",
        icon: FolderOpen,
        action: () => router.push("/admin/files"),
      },
      {
        id: "users",
        label: "Users & Recruiter Passes",
        section: "Navigate",
        keywords: "accounts recruiter pass token invite",
        icon: Users,
        action: () => router.push("/admin/users"),
      },
      {
        id: "content",
        label: "Portfolio Content CMS",
        section: "Navigate",
        keywords: "resume cv bio experience projects media",
        icon: FileText,
        action: () => router.push("/admin/content"),
      },
      {
        id: "audit",
        label: "Security Audit Logs",
        section: "Navigate",
        keywords: "logs events security history",
        icon: ScrollText,
        action: () => router.push("/admin/audit"),
      },
      {
        id: "settings",
        label: "Settings, Sessions & Backups",
        section: "Navigate",
        keywords: "password sessions backup retention",
        icon: Settings,
        action: () => router.push("/admin/settings"),
      },
      {
        id: "portfolio",
        label: "View Public Stealth Portfolio",
        section: "Actions",
        keywords: "public site home",
        icon: Globe,
        action: () => window.open("/", "_blank", "noopener,noreferrer"),
      },
      {
        id: "signout",
        label: "Sign Out of Admin Session",
        section: "Actions",
        keywords: "logout exit",
        icon: LogOut,
        action: onSignOut,
      },
    ],
    [router, onSignOut]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.keywords.toLowerCase().includes(q) ||
        it.section.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].action();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, selectedIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: "spring", duration: 0.28, bounce: 0 }}
            className="glass-panel relative z-10 w-full max-w-lg overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
              <Search className="h-4 w-4 text-muted" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page or action..."
                className="flex-1 bg-transparent text-sm text-primary placeholder:text-muted/60 focus:outline-none"
              />
              <kbd className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-muted">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-muted">No matching commands.</p>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        item.action();
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        active ? "bg-accent/15 text-primary" : "text-muted hover:text-primary"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`h-4 w-4 ${active ? "text-accent" : "text-muted"}`} />
                        <span className="font-medium">{item.label}</span>
                      </span>
                      <span className="font-mono text-[10px] text-muted">{item.section}</span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
