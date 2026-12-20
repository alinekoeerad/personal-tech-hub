"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, Minimize2, Terminal as TerminalIcon } from "lucide-react";

interface TerminalProfile {
  full_name: string;
  headline: string;
  has_resume: boolean;
  social_links: Record<string, string>;
}

interface TerminalProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  tech_stack: string[];
  allow_access_request?: boolean;
}

interface TerminalGaragePost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  language: "en" | "fa";
}

interface TerminalExperience {
  id: string;
  title: string;
  subtitle: string;
}

interface TerminalSkill {
  id: string;
  title: string;
  description: string;
}

interface HeroTerminalProps {
  profile: TerminalProfile;
  projects: TerminalProject[];
  garagePosts: TerminalGaragePost[];
  experiences: TerminalExperience[];
  skills: TerminalSkill[];
  loading: boolean;
  onRequestProject: (slug: string) => void;
}

type LineKind = "cmd" | "text" | "ok" | "muted" | "link";

interface TermLine {
  id: string;
  kind: LineKind;
  text: string;
  href?: string;
  external?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

const THEME_ORDER = ["raphael", "donatello", "leonardo", "michelangelo"] as const;

const TURTLE_THEMES: Record<
  string,
  { accent: string; accentRgb: string; info: string; infoRgb: string; label: string }
> = {
  raphael: {
    accent: "#EF4444",
    accentRgb: "239 68 68",
    info: "#F87171",
    infoRgb: "248 113 113",
    label: "Raphael (Crimson)",
  },
  donatello: {
    accent: "#A855F7",
    accentRgb: "168 85 247",
    info: "#C084FC",
    infoRgb: "192 132 252",
    label: "Donatello (Purple)",
  },
  leonardo: {
    accent: "#3B82F6",
    accentRgb: "59 130 246",
    info: "#60A5FA",
    infoRgb: "96 165 250",
    label: "Leonardo (Blue)",
  },
  michelangelo: {
    accent: "#F97316",
    accentRgb: "249 115 22",
    info: "#FB923C",
    infoRgb: "251 146 60",
    label: "Michelangelo (Orange)",
  },
};

export function HeroTerminal({
  profile,
  projects,
  garagePosts,
  experiences,
  skills,
  loading,
  onRequestProject,
}: HeroTerminalProps) {
  const router = useRouter();
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bootedRef = useRef(false);
  const idSeq = useRef(0);

  const [lines, setLines] = useState<TermLine[]>([]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [expanded, setExpanded] = useState(false);
  const [themeIdx, setThemeIdx] = useState(0);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const nextId = () => {
    idSeq.current += 1;
    return `tl-${idSeq.current}`;
  };

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
      }
    });
  }, []);

  const runBoot = useCallback(() => {
    const featuredNames = projects
      .slice(0, 3)
      .map((p) => p.name)
      .join(" · ");

    const initial: TermLine[] = [
      { id: nextId(), kind: "cmd", text: "whoami" },
      {
        id: nextId(),
        kind: "text",
        text: `${profile.full_name} — ${profile.headline}`,
      },
      { id: nextId(), kind: "cmd", text: "pth status --live" },
      {
        id: nextId(),
        kind: "ok",
        text: `✓ ${projects.length} Projects · ${garagePosts.length} Garage Posts · ${experiences.length} Roles${
          featuredNames ? ` — [${featuredNames}]` : ""
        }`,
      },
      {
        id: nextId(),
        kind: "muted",
        text: "Type 'help' or click a command above (try: open <slug>, request <slug>, search <q>, theme donatello).",
      },
    ];

    setLines(initial);
    scrollToBottom();
  }, [profile.full_name, profile.headline, projects, garagePosts.length, experiences.length, scrollToBottom]);

  useEffect(() => {
    if (loading || bootedRef.current) return;
    bootedRef.current = true;
    runBoot();
  }, [loading, runBoot]);

  // Fallback boot if portfolio takes >1.5s or fails
  useEffect(() => {
    const t = setTimeout(() => {
      if (!bootedRef.current) {
        bootedRef.current = true;
        runBoot();
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [runBoot]);

  const append = useCallback(
    (newLines: Omit<TermLine, "id">[]) => {
      setLines((prev) => [
        ...prev,
        ...newLines.map((l) => ({ ...l, id: nextId() })),
      ]);
      scrollToBottom();
    },
    [scrollToBottom]
  );

  const execute = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;

      setHistory((prev) => [trimmed, ...prev.slice(0, 24)]);
      setHistoryIdx(-1);

      const parts = trimmed.split(/\s+/);
      const cmd = parts[0].toLowerCase();
      const arg = parts.slice(1).join(" ").trim();

      if (cmd === "clear") {
        setLines([]);
        return;
      }
      if (cmd === "replay") {
        runBoot();
        return;
      }

      const out: Omit<TermLine, "id">[] = [{ kind: "cmd", text: trimmed }];

      if (cmd === "help") {
        out.push(
          {
            kind: "text",
            text: "whoami | projects | garage | skills | experience | contact | neofetch",
          },
          {
            kind: "muted",
            text: "open <slug> · request <slug> · search <keyword> · resume · theme <raphael|donatello|leonardo|michelangelo> · clear",
          }
        );
      } else if (cmd === "whoami") {
        out.push({
          kind: "text",
          text: `${profile.full_name} — ${profile.headline}`,
        });
      } else if (cmd === "projects") {
        if (projects.length === 0) {
          out.push({ kind: "muted", text: "No published projects found." });
        } else {
          for (const p of projects) {
            out.push({
              kind: "link",
              text: `✓ ${p.slug.padEnd(20, " ")} — ${p.name}`,
              href: `/projects/${p.slug}`,
              actionLabel: p.allow_access_request ? "Request Access" : undefined,
              onAction: p.allow_access_request ? () => onRequestProject(p.slug) : undefined,
            });
          }
        }
      } else if (cmd === "garage") {
        if (garagePosts.length === 0) {
          out.push({ kind: "muted", text: "No Garage posts published yet." });
        } else {
          for (const g of garagePosts) {
            out.push({
              kind: "link",
              text: `• [${g.language.toUpperCase()}] ${g.slug} — ${g.title}`,
              href: `/garage/${g.slug}`,
            });
          }
        }
      } else if (cmd === "skills") {
        if (skills.length === 0) {
          out.push({ kind: "muted", text: "No skills entries found." });
        } else {
          for (const s of skills) {
            out.push({
              kind: "text",
              text: `${s.title}: ${s.description}`,
            });
          }
        }
      } else if (cmd === "experience") {
        if (experiences.length === 0) {
          out.push({ kind: "muted", text: "No experience entries found." });
        } else {
          for (const e of experiences) {
            out.push({
              kind: "text",
              text: `• ${e.title}${e.subtitle ? ` (${e.subtitle})` : ""}`,
            });
          }
        }
      } else if (cmd === "contact") {
        const entries = Object.entries(profile.social_links || {}).filter(([, v]) => v?.trim());
        if (entries.length === 0) {
          out.push({ kind: "muted", text: "No social links configured." });
        } else {
          for (const [k, v] of entries) {
            const href =
              k === "email" && !v.startsWith("mailto:") ? `mailto:${v}` : v;
            out.push({
              kind: "link",
              text: `${k}: ${v}`,
              href,
              external: k !== "email",
            });
          }
        }
      } else if (cmd === "neofetch") {
        out.push(
          { kind: "ok", text: `user@pth: ${profile.full_name}` },
          { kind: "text", text: `role: ${profile.headline}` },
          {
            kind: "text",
            text: `modules: ${projects.length} projects · ${garagePosts.length} garage · ${skills.length} skill groups`,
          },
          { kind: "muted", text: "stack: Go 1.26 · Next.js 15 · PostgreSQL 16 · S3" }
        );
      } else if (cmd === "resume") {
        if (profile.has_resume) {
          out.push({ kind: "ok", text: "Opening Resume PDF..." });
          window.open("/api/v1/public/resume", "_blank", "noopener,noreferrer");
        } else {
          out.push({ kind: "muted", text: "Resume PDF is not uploaded yet." });
        }
      } else if (cmd === "open") {
        const q = arg.toLowerCase();
        const proj = projects.find(
          (p) => p.slug.toLowerCase() === q || p.name.toLowerCase().includes(q)
        );
        if (proj) {
          out.push({ kind: "ok", text: `Navigating to /projects/${proj.slug}...` });
          router.push(`/projects/${proj.slug}`);
        } else {
          const post = garagePosts.find(
            (g) => g.slug.toLowerCase() === q || g.title.toLowerCase().includes(q)
          );
          if (post) {
            out.push({ kind: "ok", text: `Navigating to /garage/${post.slug}...` });
            router.push(`/garage/${post.slug}`);
          } else {
            out.push({
              kind: "muted",
              text: `Target '${arg || ""}' not found. Run 'projects' or 'garage' to see slugs.`,
            });
          }
        }
      } else if (cmd === "request") {
        const q = arg.toLowerCase();
        const proj = projects.find(
          (p) => p.slug.toLowerCase() === q || p.name.toLowerCase().includes(q)
        );
        if (proj && proj.allow_access_request) {
          out.push({ kind: "ok", text: `Opening access request for ${proj.name}...` });
          onRequestProject(proj.slug);
        } else if (proj) {
          out.push({
            kind: "muted",
            text: `${proj.name} does not require demo access approval.`,
          });
        } else {
          out.push({
            kind: "muted",
            text: `Project '${arg || ""}' not found. Run 'projects' to list slugs.`,
          });
        }
      } else if (cmd === "search" || cmd === "grep") {
        const q = arg.toLowerCase();
        if (!q) {
          out.push({ kind: "muted", text: "Usage: search <keyword>" });
        } else {
          const matchedProj = projects.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              p.tech_stack.some((t) => t.toLowerCase().includes(q))
          );
          const matchedGarage = garagePosts.filter(
            (g) =>
              g.title.toLowerCase().includes(q) ||
              g.summary.toLowerCase().includes(q)
          );
          const matchedSkills = skills.filter(
            (s) =>
              s.title.toLowerCase().includes(q) ||
              s.description.toLowerCase().includes(q)
          );
          if (
            matchedProj.length === 0 &&
            matchedGarage.length === 0 &&
            matchedSkills.length === 0
          ) {
            out.push({ kind: "muted", text: `No matches for '${arg}'.` });
          } else {
            for (const p of matchedProj) {
              out.push({
                kind: "link",
                text: `[project] ${p.name}`,
                href: `/projects/${p.slug}`,
              });
            }
            for (const g of matchedGarage) {
              out.push({
                kind: "link",
                text: `[garage] ${g.title}`,
                href: `/garage/${g.slug}`,
              });
            }
            for (const s of matchedSkills) {
              out.push({
                kind: "text",
                text: `[skill] ${s.title}: ${s.description}`,
              });
            }
          }
        }
      } else if (cmd === "theme") {
        const key = arg.toLowerCase();
        const applyTheme = (themeKey: string) => {
          const t = TURTLE_THEMES[themeKey];
          const root = document.documentElement;
          root.style.setProperty("--accent", t.accent);
          root.style.setProperty("--accent-rgb", t.accentRgb);
          root.style.setProperty("--status-info", t.info);
          root.style.setProperty("--status-info-rgb", t.infoRgb);
          const idx = THEME_ORDER.indexOf(themeKey as (typeof THEME_ORDER)[number]);
          if (idx >= 0) setThemeIdx(idx);
          out.push({ kind: "ok", text: `✓ Theme switched to ${t.label}` });
        };

        if (!key || key === "next") {
          const nextIdx = (themeIdx + 1) % THEME_ORDER.length;
          applyTheme(THEME_ORDER[nextIdx]);
        } else if (TURTLE_THEMES[key]) {
          applyTheme(key);
        } else {
          out.push({
            kind: "muted",
            text: "Themes: theme | theme raphael | donatello | leonardo | michelangelo",
          });
        }
      } else {
        out.push({
          kind: "muted",
          text: `command not found: ${cmd} (type 'help')`,
        });
      }

      append(out);
    },
    [
      append,
      experiences,
      garagePosts,
      onRequestProject,
      profile,
      projects,
      router,
      runBoot,
      skills,
      themeIdx,
    ]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    execute(input);
    setInput("");
  };

  const quickCmds = [
    "whoami",
    "projects",
    "garage",
    "skills",
    "experience",
    "contact",
    "neofetch",
    ...(profile.has_resume ? ["resume"] : []),
    "theme",
    "help",
    "replay",
    "clear",
  ];

  return (
    <>
      {expanded && (
        <div
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
        />
      )}

      <section
        aria-label="Interactive engineering terminal"
        className={
          expanded
            ? "fixed inset-4 z-50 flex flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#070709] shadow-[0_25px_70px_-15px_rgba(0,0,0,0.95)] sm:inset-10"
            : "mb-12 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#070709] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)]"
        }
        style={{
          backgroundImage:
            "radial-gradient(ellipse 65% 55% at 88% 12%, rgb(var(--accent-rgb) / 0.12), transparent 70%)",
        }}
      >
        <div className="border-b border-white/[0.07] bg-[#111114]/85 font-mono text-[11px] text-muted">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <TerminalIcon className="h-3.5 w-3.5 text-accent" />
              <span>ali@pth — zsh</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-healthy/30 bg-healthy/10 px-2 py-0.5 text-[10px] text-healthy">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-healthy" />
                ONLINE
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setExpanded((prev) => !prev);
                setTimeout(() => inputRef.current?.focus(), 20);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-muted transition hover:border-white/25 hover:text-primary"
              aria-label={expanded ? "Minimize terminal" : "Expand terminal"}
              title={expanded ? "Minimize (Esc)" : "Expand terminal"}
            >
              {expanded ? (
                <>
                  <Minimize2 className="h-3 w-3" />
                  <span>Minimize</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3 w-3" />
                  <span>Expand</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] bg-[#0D0D10] px-4 py-2">
            {quickCmds.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  execute(q);
                  inputRef.current?.focus();
                }}
                className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-muted transition hover:border-accent/50 hover:bg-accent/10 hover:text-primary"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={bodyRef}
          onClick={() => inputRef.current?.focus()}
          className={
            expanded
              ? "min-h-0 flex-1 cursor-text space-y-1.5 overflow-y-auto px-5 py-4 font-mono text-xs leading-relaxed sm:text-[13px]"
              : "h-44 cursor-text space-y-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed sm:h-48"
          }
        >
        {lines.map((line) => (
          <div key={line.id} className="whitespace-pre-wrap break-words">
            {line.kind === "cmd" ? (
              <span>
                <span className="font-semibold text-accent">ali@pth:~$</span>{" "}
                <span className="text-primary">{line.text}</span>
              </span>
            ) : line.kind === "ok" ? (
              <span className="text-healthy">{line.text}</span>
            ) : line.kind === "muted" ? (
              <span className="text-muted">{line.text}</span>
            ) : line.kind === "link" && line.href ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                {line.external ? (
                  <a
                    href={line.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-info underline decoration-info/40 underline-offset-4 hover:decoration-info"
                  >
                    {line.text}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => router.push(line.href!)}
                    className="text-left text-info underline decoration-info/40 underline-offset-4 hover:decoration-info"
                  >
                    {line.text}
                  </button>
                )}
                {line.actionLabel && line.onAction && (
                  <button
                    type="button"
                    onClick={line.onAction}
                    className="rounded border border-accent/40 bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent hover:bg-accent/25"
                  >
                    {line.actionLabel}
                  </button>
                )}
              </span>
            ) : (
              <span className="text-primary/90">{line.text}</span>
            )}
          </div>
        ))}

        <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-0.5">
          <span className="shrink-0 font-semibold text-accent">ali@pth:~$</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" && history.length > 0) {
                e.preventDefault();
                const next = Math.min(historyIdx + 1, history.length - 1);
                setHistoryIdx(next);
                setInput(history[next]);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (historyIdx <= 0) {
                  setHistoryIdx(-1);
                  setInput("");
                } else {
                  const next = historyIdx - 1;
                  setHistoryIdx(next);
                  setInput(history[next]);
                }
              }
            }}
            placeholder="type 'help', 'projects', 'open <slug>', 'search <term>'..."
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-xs text-primary caret-accent placeholder:text-muted/50 focus:outline-none"
          />
        </form>
        </div>
      </section>
    </>
  );
}
