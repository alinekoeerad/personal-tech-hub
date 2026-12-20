"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Compass,
  Cpu,
  FileDown,
  Search,
  Wrench,
  X,
} from "lucide-react";

interface CommandItem {
  id: string;
  group: "Sections" | "Projects" | "Garage" | "Actions";
  title: string;
  subtitle?: string;
  href: string;
  external?: boolean;
  icon: "section" | "project" | "garage" | "action";
}

interface PublicCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  projects: { slug: string; name: string; description: string }[];
  garagePosts: { slug: string; title: string; summary: string; language: "en" | "fa" }[];
  hasResume: boolean;
}

export function PublicCommandPalette({
  open,
  onClose,
  projects,
  garagePosts,
  hasResume,
}: PublicCommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: "sec-projects",
        group: "Sections",
        title: "Selected Works",
        subtitle: "Jump to featured projects",
        href: "#projects",
        icon: "section",
      },
      {
        id: "sec-garage",
        group: "Sections",
        title: "From the Garage",
        subtitle: "Weekend builds & engineering notes",
        href: "#garage",
        icon: "section",
      },
      {
        id: "sec-experience",
        group: "Sections",
        title: "Background & Capabilities",
        subtitle: "Experience, skills, education & achievements",
        href: "#experience",
        icon: "section",
      },
      {
        id: "sec-contact",
        group: "Sections",
        title: "Contact",
        subtitle: "Social links & reach out",
        href: "#contact",
        icon: "section",
      },
      ...projects.map((p) => ({
        id: `proj-${p.slug}`,
        group: "Projects" as const,
        title: p.name,
        subtitle: p.description,
        href: `/projects/${p.slug}`,
        icon: "project" as const,
      })),
      ...garagePosts.map((g) => ({
        id: `gar-${g.slug}`,
        group: "Garage" as const,
        title: g.title,
        subtitle: g.summary,
        href: `/garage/${g.slug}`,
        icon: "garage" as const,
      })),
      {
        id: "act-all-projects",
        group: "Actions",
        title: "All Projects Archive",
        subtitle: "Browse & filter all engineering projects",
        href: "/projects",
        icon: "action",
      },
      {
        id: "act-garage",
        group: "Actions",
        title: "Explore The Garage",
        subtitle: "Bilingual blog & experiments",
        href: "/garage",
        icon: "action",
      },
    ];

    if (hasResume) {
      list.push({
        id: "act-resume",
        group: "Actions",
        title: "Download Resume PDF",
        subtitle: "Open latest CV in new tab",
        href: "/api/v1/public/resume",
        external: true,
        icon: "action",
      });
    }

    return list;
  }, [projects, garagePosts, hasResume]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.subtitle || "").toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const navigateItem = (item: CommandItem) => {
    onClose();
    if (item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (item.href.startsWith("#")) {
      const target = document.querySelector(item.href);
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
      }
      return;
    }
    router.push(item.href);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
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
        navigateItem(filtered[selectedIndex]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, selectedIndex, onClose]);

  const renderIcon = (kind: CommandItem["icon"], id: string) => {
    if (id === "act-resume") return <FileDown className="h-4 w-4 text-accent" />;
    if (kind === "project") return <Cpu className="h-4 w-4 text-accent" />;
    if (kind === "garage") return <Wrench className="h-4 w-4 text-purple-400" />;
    if (kind === "action") return <ArrowUpRight className="h-4 w-4 text-info" />;
    return <Compass className="h-4 w-4 text-blue-400" />;
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20 sm:pt-28">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: "spring", duration: 0.25, bounce: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation"
            className="glass-panel relative z-10 w-full max-w-xl overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects, Garage posts, or jump to section..."
                className="w-full bg-transparent text-sm text-primary placeholder:text-muted/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/10 p-1 text-muted transition hover:text-primary"
                aria-label="Close quick navigation"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-4 py-8 text-center font-mono text-xs text-muted">
                  No matching results.
                </p>
              ) : (
                filtered.map((item, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => navigateItem(item)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        active ? "bg-white/[0.08] text-primary" : "text-muted hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-canvas">
                          {renderIcon(item.icon, item.id)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-primary">{item.title}</p>
                          {item.subtitle && (
                            <p className="truncate text-[11px] text-muted">{item.subtitle}</p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[10px] text-muted">
                        {item.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.06] bg-canvas/50 px-4 py-2 font-mono text-[10px] text-muted">
              <span>↑↓ Navigate · ↵ Open</span>
              <span>ESC to close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
