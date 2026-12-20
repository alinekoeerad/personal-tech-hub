"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Briefcase,
  Code2,
  Cpu,
  Eye,
  FileDown,
  Globe,
  GraduationCap,
  KeyRound,
  Linkedin,
  Mail,
  Pin,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { AccessRequestModal } from "@/components/ui/AccessRequestModal";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { PublicCommandPalette } from "@/components/ui/PublicCommandPalette";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { SectionBadge } from "@/components/ui/SectionBadge";

interface Profile {
  full_name: string;
  headline: string;
  hero_title?: string;
  bio_markdown: string;
  bio_direction?: "ltr" | "rtl";
  has_avatar?: boolean;
  has_resume: boolean;
  social_links: Record<string, string>;
}

interface Entry {
  id: string;
  entry_type: "experience" | "education" | "skill" | "achievement";
  title: string;
  subtitle: string;
  description: string;
  text_direction?: "ltr" | "rtl";
  sort_order?: number;
  has_image?: boolean;
  image_caption?: string;
}

interface MediaItem {
  id: string;
  media_type: "image" | "video";
  caption: string;
}

interface PublicProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  tech_stack: string[];
  github_url: string;
  live_url?: string;
  live_url_label?: string;
  allow_access_request?: boolean;
  access_request_label?: string;
  is_featured?: boolean;
  text_direction?: "ltr" | "rtl";
  media: MediaItem[];
}

interface GaragePost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  language: "en" | "fa";
  tags: string[];
  has_cover: boolean;
  is_pinned: boolean;
  view_count: number;
  published_at?: string;
  created_at: string;
}

const fallbackProfile: Profile = {
  full_name: "Ali Nekoee Rad",
  headline: "Software & AI Systems Engineer",
  hero_title: "Building resilient backend infrastructure and agentic AI systems.",
  bio_markdown:
    "Designing resilient Go/Python backend systems, self-hosted container platforms, observability pipelines, and agentic AI workflows.",
  has_avatar: false,
  has_resume: false,
  social_links: { github: "https://github.com/alinekoeerad" },
};

function renderInlineLinks(text: string) {
  const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const label = match[1];
    const url = match[2];
    parts.push(
      <a
        key={`${url}-${match.index}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent underline decoration-accent/40 underline-offset-4 transition hover:decoration-accent"
      >
        {label}
      </a>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? (
    <>
      {parts.map((part, idx) => (
        <Fragment key={idx}>{part}</Fragment>
      ))}
    </>
  ) : (
    text
  );
}

function parseSkillChips(text: string): string[] | null {
  if (!text || text.includes("](http")) return null;
  if (!text.includes(",") && !text.includes("،")) return null;
  const parts = text
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length >= 2 ? parts : null;
}

interface SocialItem {
  key: string;
  label: string;
  href: string;
  external: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

function getSocialItems(socialLinks: Record<string, string> | undefined): SocialItem[] {
  if (!socialLinks) return [];
  const items: SocialItem[] = [];
  const github = socialLinks.github?.trim();
  const linkedin = socialLinks.linkedin?.trim();
  const email = socialLinks.email?.trim();
  const telegram = socialLinks.telegram?.trim();
  const website = socialLinks.website?.trim();

  if (github) {
    items.push({ key: "github", label: "GitHub", href: github, external: true, icon: Code2 });
  }
  if (linkedin) {
    items.push({
      key: "linkedin",
      label: "LinkedIn",
      href: linkedin,
      external: true,
      icon: Linkedin,
    });
  }
  if (email) {
    const mailHref = email.startsWith("mailto:") ? email : `mailto:${email}`;
    items.push({ key: "email", label: email.replace(/^mailto:/i, ""), href: mailHref, external: false, icon: Mail });
  }
  if (telegram) {
    items.push({ key: "telegram", label: "Telegram", href: telegram, external: true, icon: Send });
  }
  if (website) {
    items.push({ key: "website", label: "Website", href: website, external: true, icon: Globe });
  }
  return items;
}

function EntryImageThumb({
  entry,
  onOpen,
}: {
  entry: Entry;
  onOpen: (src: string, caption: string) => void;
}) {
  if (!entry.has_image) return null;
  const src = `/api/v1/public/entries/${entry.id}/image`;
  const caption = entry.image_caption || entry.title;
  return (
    <button
      type="button"
      onClick={() => onOpen(src, caption)}
      className="group/img mt-2.5 block overflow-hidden rounded-xl border border-white/10 bg-canvas/80 text-left transition hover:border-white/25"
    >
      <img
        src={src}
        alt={caption}
        loading="lazy"
        className="max-h-36 w-full object-cover transition duration-300 group-hover/img:scale-[1.02]"
      />
      {entry.image_caption && (
        <span className="block px-2.5 py-1.5 font-mono text-[11px] text-muted">
          {entry.image_caption}
        </span>
      )}
    </button>
  );
}

export default function PortfolioHomePage() {
  const [profile, setProfile] = useState<Profile>(fallbackProfile);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [garagePosts, setGaragePosts] = useState<GaragePost[]>([]);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);
  const [requestProject, setRequestProject] = useState<PublicProject | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");

  const fetchPortfolio = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/v1/public/portfolio");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data.profile) setProfile(data.profile);
      if (data.entries) setEntries(data.entries);
      if (data.projects) setProjects(data.projects);
      if (data.garage_posts) setGaragePosts(data.garage_posts);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPortfolio();
  }, [fetchPortfolio]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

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

  useEffect(() => {
    const ids = ["projects", "garage", "experience", "contact"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (obsEntries) => {
        const visible = obsEntries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0.05 }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [projects.length, garagePosts.length, entries.length]);

  const experiences = entries.filter((e) => e.entry_type === "experience");
  const skills = entries.filter((e) => e.entry_type === "skill");
  const education = entries.filter((e) => e.entry_type === "education");
  const achievements = entries.filter((e) => e.entry_type === "achievement");
  const socialItems = getSocialItems(profile.social_links);

  const featuredProjects = projects.filter((p) => p.is_featured !== false);
  const displayProjects = featuredProjects.length > 0 ? featuredProjects : projects;

  const projectsGridClass =
    displayProjects.length === 1
      ? "grid gap-6 grid-cols-1"
      : displayProjects.length === 3
        ? "grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
        : "grid gap-6 grid-cols-1 md:grid-cols-2";

  const toggleCard = (key: string) =>
    setExpandedCards((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <a
            href="#"
            className="inline-flex items-center gap-2.5 font-mono text-sm font-medium tracking-tight text-primary transition hover:opacity-80"
          >
            <BrandLogo className="h-7 w-7 shrink-0" />
            <span>{profile.full_name}</span>
          </a>

          <nav className="flex items-center gap-4 text-xs font-medium text-muted sm:gap-5">
            <a
              href="#projects"
              className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                activeSection === "projects" ? "text-primary" : ""
              }`}
            >
              {activeSection === "projects" && (
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              )}
              <span>Projects</span>
            </a>
            <Link
              href="/garage"
              className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                activeSection === "garage" ? "text-primary" : ""
              }`}
            >
              {activeSection === "garage" && (
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              )}
              <span>Garage</span>
            </Link>
            <a
              href="#experience"
              className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                activeSection === "experience" ? "text-primary" : ""
              }`}
            >
              {activeSection === "experience" && (
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              )}
              <span>Experience</span>
            </a>
            {socialItems.length > 0 && (
              <a
                href="#contact"
                className={`hidden items-center gap-1.5 transition hover:text-primary sm:inline-flex ${
                  activeSection === "contact" ? "text-primary" : ""
                }`}
              >
                {activeSection === "contact" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                )}
                <span>Contact</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-muted hover:border-white/20 hover:text-primary"
              aria-label="Quick search"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="hidden text-[10px] text-muted/80 sm:inline">Ctrl K</kbd>
            </button>
            {profile.has_resume && (
              <a
                href="/api/v1/public/resume"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-primary hover:bg-white/[0.1]"
              >
                <FileDown className="h-3.5 w-3.5 text-accent" />
                <span className="hidden sm:inline">Resume PDF</span>
                <span className="sm:hidden">CV</span>
              </a>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col px-6 pb-20 pt-16 sm:pt-24">
        {loadError && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-primary">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-warning" />
              <span>Could not load live portfolio data. Showing cached defaults.</span>
            </div>
            <button
              type="button"
              onClick={fetchPortfolio}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 font-mono text-xs hover:bg-white/[0.12]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", duration: 0.45, bounce: 0 }}
          className="relative"
        >
          <div
            aria-hidden="true"
            className="bg-grid-stealth pointer-events-none absolute -inset-x-6 -top-16 bottom-0 -z-10 opacity-75"
          />

          <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                {profile.has_avatar && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        src: "/api/v1/public/avatar",
                        caption: profile.full_name,
                      })
                    }
                    className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-surface transition hover:border-accent/60 lg:hidden"
                    aria-label={`View ${profile.full_name} photo`}
                  >
                    <img
                      src="/api/v1/public/avatar"
                      alt={profile.full_name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </button>
                )}

                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-muted">
                  <Terminal className="h-3.5 w-3.5 text-accent" />
                  <span>{profile.headline}</span>
                </div>
              </div>

              <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-primary sm:text-5xl lg:text-[3.4rem]">
                {profile.hero_title ||
                  "Building resilient backend infrastructure and agentic AI systems."}
              </h1>

              <div
                dir={profile.bio_direction === "rtl" ? "rtl" : "ltr"}
                className={`max-w-2xl text-base leading-relaxed text-muted sm:text-lg [&_p]:text-base [&_p]:leading-relaxed [&_p]:text-muted sm:[&_p]:text-lg ${
                  profile.bio_direction === "rtl" ? "font-fa" : ""
                }`}
              >
                <MarkdownRenderer content={profile.bio_markdown} />
              </div>

              {socialItems.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {socialItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <a
                        key={item.key}
                        href={item.href}
                        target={item.external ? "_blank" : undefined}
                        rel={item.external ? "noopener noreferrer" : undefined}
                        className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-muted transition hover:border-white/20 hover:text-primary"
                      >
                        <Icon className="h-3.5 w-3.5 text-accent" />
                        <span>{item.label}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            <aside className="glass-panel space-y-5 rounded-2xl p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {profile.has_avatar ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          src: "/api/v1/public/avatar",
                          caption: profile.full_name,
                        })
                      }
                      className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-canvas transition hover:border-accent/60"
                      aria-label={`View ${profile.full_name} photo`}
                    >
                      <img
                        src="/api/v1/public/avatar"
                        alt={profile.full_name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </button>
                  ) : (
                    <BrandLogo className="h-11 w-11 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-primary">
                      {profile.full_name}
                    </p>
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-healthy" />
                      <span>Active · Tehran</span>
                    </p>
                  </div>
                </div>
                <BrandLogo className="h-9 w-9 shrink-0 opacity-90" />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <a
                  href="#projects"
                  className="rounded-xl border border-white/[0.07] bg-canvas/70 p-3 text-center transition hover:border-red-500/35"
                >
                  <p className="font-mono text-lg font-semibold tabular-nums text-primary">
                    {projects.length}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Projects
                  </p>
                </a>
                <Link
                  href="/garage"
                  className="rounded-xl border border-white/[0.07] bg-canvas/70 p-3 text-center transition hover:border-purple-500/35"
                >
                  <p className="font-mono text-lg font-semibold tabular-nums text-primary">
                    {garagePosts.length}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Garage
                  </p>
                </Link>
                <a
                  href="#experience"
                  className="rounded-xl border border-white/[0.07] bg-canvas/70 p-3 text-center transition hover:border-blue-500/35"
                >
                  <p className="font-mono text-lg font-semibold tabular-nums text-primary">
                    {experiences.length}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Roles
                  </p>
                </a>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-4">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="btn-press flex w-full items-center justify-between rounded-xl border border-white/10 bg-canvas/80 px-3.5 py-2 font-mono text-xs text-muted hover:border-white/20 hover:text-primary"
                >
                  <span className="inline-flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-accent" />
                    <span>Quick Jump...</span>
                  </span>
                  <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px]">
                    Ctrl K
                  </kbd>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/projects"
                    className="btn-press inline-flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-[11px] text-primary hover:bg-white/[0.08]"
                  >
                    <span>All Projects</span>
                    <ArrowUpRight className="h-3 w-3 text-accent" />
                  </Link>
                  <Link
                    href="/garage"
                    className="btn-press inline-flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-[11px] text-primary hover:bg-white/[0.08]"
                  >
                    <span>The Garage</span>
                    <ArrowUpRight className="h-3 w-3 text-purple-400" />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </motion.section>

        <section id="projects" className="mt-24 space-y-8 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.07] pb-4">
            <div className="flex items-center gap-3.5">
              <SectionBadge turtle="raphael" size="md" alt="Projects" />
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-primary">Selected Works</h2>
                <p className="mt-1 text-xs text-muted">
                  Systems engineering, distributed backends, and applied AI architecture.
                </p>
              </div>
            </div>
            {projects.length > 0 && (
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
              >
                <span>All Projects ({projects.length})</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {loading && projects.length === 0 ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="glass-card h-56 animate-pulse rounded-2xl p-6" />
              <div className="glass-card h-56 animate-pulse rounded-2xl p-6" />
            </div>
          ) : displayProjects.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-sm text-muted">
              Selected engineering case studies will appear here shortly.
            </div>
          ) : (
            <div className={projectsGridClass}>
              {displayProjects.map((project, idx) => {
                const previewMedia = project.media.slice(0, 1);
                const extraMediaCount = Math.max(0, project.media.length - 1);
                const isSpotlight = idx === 0 && displayProjects.length >= 2;
                const spotlightSpan =
                  displayProjects.length === 3 ? "md:col-span-2 lg:col-span-3" : "md:col-span-2";
                const visibleTech = project.tech_stack.slice(0, 4);
                const hiddenTechCount = Math.max(0, project.tech_stack.length - 4);

                return (
                  <article
                    key={project.id}
                    className={`glass-card card-raphael group flex flex-col justify-between rounded-2xl p-6 ${
                      isSpotlight ? spotlightSpan : ""
                    }`}
                  >
                    <div
                      className={
                        isSpotlight && previewMedia.length > 0
                          ? "grid gap-6 md:grid-cols-[1.1fr_0.9fr] md:items-center"
                          : undefined
                      }
                    >
                      <div>
                        <div className="mb-5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-canvas/80">
                              <Cpu className="h-4 w-4 text-accent" />
                            </div>
                            {isSpotlight && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-accent">
                                <Sparkles className="h-3 w-3" />
                                Featured
                              </span>
                            )}
                          </div>
                          {project.github_url && (
                            <a
                              href={project.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-press inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-xs text-muted hover:border-white/20 hover:text-primary"
                            >
                              <span>GitHub</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>

                        <div
                          dir={project.text_direction === "rtl" ? "rtl" : "ltr"}
                          className={project.text_direction === "rtl" ? "font-fa" : ""}
                        >
                          <Link
                            href={`/projects/${project.slug}`}
                            className={`block font-semibold tracking-tight text-primary transition hover:text-accent ${
                              isSpotlight ? "text-xl" : "text-lg"
                            }`}
                          >
                            {project.name}
                          </Link>
                          <p className="mt-2 text-sm leading-relaxed text-muted">
                            {project.description}
                          </p>
                        </div>
                      </div>

                      {previewMedia.length > 0 && (
                        <div className={isSpotlight ? "space-y-2" : "mt-5 space-y-2"}>
                          {previewMedia.map((m) =>
                            m.media_type === "video" ? (
                              <video
                                key={m.id}
                                controls
                                playsInline
                                preload="metadata"
                                className="w-full rounded-xl border border-white/10 bg-canvas"
                                src={`/api/v1/public/media/${m.id}`}
                              />
                            ) : (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() =>
                                  setLightbox({
                                    src: `/api/v1/public/media/${m.id}`,
                                    caption: m.caption || project.name,
                                  })
                                }
                                className="block w-full overflow-hidden rounded-xl border border-white/10 bg-canvas text-left transition hover:border-white/25"
                              >
                                <img
                                  src={`/api/v1/public/media/${m.id}`}
                                  alt={m.caption || project.name}
                                  loading="lazy"
                                  className={`w-full object-cover transition duration-300 group-hover:scale-[1.01] ${
                                    isSpotlight ? "max-h-64" : "max-h-56"
                                  }`}
                                />
                              </button>
                            )
                          )}
                          {extraMediaCount > 0 && (
                            <Link
                              href={`/projects/${project.slug}`}
                              className="inline-block font-mono text-[11px] text-muted transition hover:text-accent"
                            >
                              +{extraMediaCount} more in case study
                            </Link>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 space-y-4 pt-2">
                      {visibleTech.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {visibleTech.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-lg border border-white/[0.08] bg-canvas/80 px-2.5 py-1 font-mono text-[11px] text-muted"
                            >
                              {tech}
                            </span>
                          ))}
                          {hiddenTechCount > 0 && (
                            <span className="rounded-lg border border-white/[0.08] bg-canvas/60 px-2.5 py-1 font-mono text-[11px] text-muted/80">
                              +{hiddenTechCount}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {project.live_url && (
                            <a
                              href={project.live_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-press inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[11px] text-primary hover:border-white/30 hover:bg-white/[0.1]"
                            >
                              <Globe className="h-3 w-3 text-info" />
                              <span>{project.live_url_label || "Live Demo"}</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                          {project.allow_access_request && (
                            <button
                              type="button"
                              onClick={() => setRequestProject(project)}
                              className="btn-press inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-3 py-1 font-mono text-[11px] text-accent hover:bg-accent/25"
                            >
                              <KeyRound className="h-3 w-3" />
                              <span>{project.access_request_label || "Request Demo Access"}</span>
                            </button>
                          )}
                        </div>

                        <Link
                          href={`/projects/${project.slug}`}
                          className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
                        >
                          <span>Case Study</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {garagePosts.length > 0 && (
          <section id="garage" className="mt-24 space-y-8 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.07] pb-4">
              <div className="flex items-center gap-3.5">
                <SectionBadge turtle="donatello" size="md" alt="Garage" />
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-primary">
                    From the Garage
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Weekend builds, everyday tools, and bilingual engineering notes.
                  </p>
                </div>
              </div>
              <Link
                href="/garage"
                className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
              >
                <span>Explore Garage</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div
              className={
                garagePosts.length === 1
                  ? "grid gap-6 grid-cols-1"
                  : garagePosts.length === 3
                    ? "grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                    : "grid gap-6 grid-cols-1 md:grid-cols-2"
              }
            >
              {garagePosts.map((post) => {
                const isRtl = post.language === "fa";
                return (
                  <article
                    key={post.id}
                    className="glass-card card-donatello group flex flex-col justify-between rounded-2xl p-6"
                  >
                    <div>
                      {post.has_cover && (
                        <Link
                          href={`/garage/${post.slug}`}
                          className="mb-4 block overflow-hidden rounded-xl border border-white/10 bg-canvas"
                        >
                          <img
                            src={`/api/v1/public/garage/${post.id}/cover`}
                            alt={post.title}
                            loading="lazy"
                            className="h-40 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                          />
                        </Link>
                      )}

                      <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] text-muted">
                        <div className="flex items-center gap-2">
                          {post.is_pinned && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-2 py-0.5 text-accent">
                              <Pin className="h-3 w-3" /> Pinned
                            </span>
                          )}
                          <span className="rounded-md border border-white/10 bg-canvas px-1.5 py-0.5 uppercase">
                            {post.language}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {post.view_count}
                        </span>
                      </div>

                      <div dir={isRtl ? "rtl" : "ltr"} className={isRtl ? "font-fa" : ""}>
                        <Link
                          href={`/garage/${post.slug}`}
                          className="block text-base font-semibold tracking-tight text-primary transition hover:text-accent"
                        >
                          {post.title}
                        </Link>
                        {post.summary && (
                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted">
                            {post.summary}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(post.tags || []).slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="rounded-lg border border-white/[0.08] bg-canvas/80 px-2 py-0.5 font-mono text-[11px] text-muted"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                      <Link
                        href={`/garage/${post.slug}`}
                        className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
                      >
                        <span>{isRtl ? "مطالعه" : "Read"}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {(experiences.length > 0 ||
          skills.length > 0 ||
          education.length > 0 ||
          achievements.length > 0) && (
          <section id="experience" className="mt-24 space-y-8 scroll-mt-24">
            <div className="flex items-center gap-3.5 border-b border-white/[0.07] pb-4">
              <SectionBadge turtle="leonardo" size="md" alt="Background & Capabilities" />
              <h2 className="text-xl font-semibold tracking-tight text-primary">
                Background &amp; Capabilities
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {experiences.length > 0 && (
                <div className="glass-card card-leonardo rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <Briefcase className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Experience</h3>
                  </div>
                  <div className="relative space-y-5 border-l border-white/10 pl-5">
                    {(expandedCards.experience ? experiences : experiences.slice(0, 4)).map((e) => (
                      <div
                        key={e.id}
                        dir={e.text_direction === "rtl" ? "rtl" : "ltr"}
                        className={`relative ${e.text_direction === "rtl" ? "font-fa" : ""}`}
                      >
                        <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-accent bg-canvas" />
                        <p className="text-sm font-medium text-primary">{e.title}</p>
                        {e.subtitle && (
                          <p className="mt-0.5 font-mono text-xs text-info">{e.subtitle}</p>
                        )}
                        {e.description && (
                          <p className="mt-1.5 text-xs leading-relaxed text-muted">
                            {renderInlineLinks(e.description)}
                          </p>
                        )}
                        <EntryImageThumb
                          entry={e}
                          onOpen={(src, caption) => setLightbox({ src, caption })}
                        />
                      </div>
                    ))}
                  </div>
                  {experiences.length > 4 && (
                    <button
                      type="button"
                      onClick={() => toggleCard("experience")}
                      className="mt-4 font-mono text-xs text-accent hover:underline"
                    >
                      {expandedCards.experience ? "Show less" : `Show all (${experiences.length})`}
                    </button>
                  )}
                </div>
              )}

              {skills.length > 0 && (
                <div className="glass-card card-leonardo rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <Code2 className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Technical Skills</h3>
                  </div>
                  <div className="space-y-4">
                    {(expandedCards.skills ? skills : skills.slice(0, 4)).map((s) => {
                      const chips = s.description ? parseSkillChips(s.description) : null;
                      return (
                        <div
                          key={s.id}
                          dir={s.text_direction === "rtl" ? "rtl" : "ltr"}
                          className={`rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-3 ${
                            s.text_direction === "rtl" ? "font-fa" : ""
                          }`}
                        >
                          <p className="text-xs font-semibold text-primary">{s.title}</p>
                          {s.subtitle && (
                            <p className="mt-0.5 font-mono text-[11px] text-info">{s.subtitle}</p>
                          )}
                          {chips ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {chips.map((chip) => (
                                <span
                                  key={chip}
                                  className="rounded-lg border border-white/[0.08] bg-surface px-2 py-0.5 font-mono text-[11px] text-muted"
                                >
                                  {chip}
                                </span>
                              ))}
                            </div>
                          ) : (
                            s.description && (
                              <p className="mt-1 font-mono text-xs leading-relaxed text-muted">
                                {renderInlineLinks(s.description)}
                              </p>
                            )
                          )}
                          <EntryImageThumb
                            entry={s}
                            onOpen={(src, caption) => setLightbox({ src, caption })}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {skills.length > 4 && (
                    <button
                      type="button"
                      onClick={() => toggleCard("skills")}
                      className="mt-4 font-mono text-xs text-accent hover:underline"
                    >
                      {expandedCards.skills ? "Show less" : `Show all (${skills.length})`}
                    </button>
                  )}
                </div>
              )}

              {education.length > 0 && (
                <div className="glass-card card-leonardo rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <GraduationCap className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Education</h3>
                  </div>
                  <div className="relative space-y-5 border-l border-white/10 pl-5">
                    {(expandedCards.education ? education : education.slice(0, 4)).map((ed) => (
                      <div
                        key={ed.id}
                        dir={ed.text_direction === "rtl" ? "rtl" : "ltr"}
                        className={`relative ${ed.text_direction === "rtl" ? "font-fa" : ""}`}
                      >
                        <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-accent bg-canvas" />
                        <p className="text-sm font-medium text-primary">{ed.title}</p>
                        {ed.subtitle && (
                          <p className="mt-0.5 font-mono text-xs text-info">{ed.subtitle}</p>
                        )}
                        {ed.description && (
                          <p className="mt-1.5 text-xs leading-relaxed text-muted">
                            {renderInlineLinks(ed.description)}
                          </p>
                        )}
                        <EntryImageThumb
                          entry={ed}
                          onOpen={(src, caption) => setLightbox({ src, caption })}
                        />
                      </div>
                    ))}
                  </div>
                  {education.length > 4 && (
                    <button
                      type="button"
                      onClick={() => toggleCard("education")}
                      className="mt-4 font-mono text-xs text-accent hover:underline"
                    >
                      {expandedCards.education ? "Show less" : `Show all (${education.length})`}
                    </button>
                  )}
                </div>
              )}

              {achievements.length > 0 && (
                <div className="glass-card card-leonardo rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <Award className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Achievements</h3>
                  </div>
                  <div className="space-y-4">
                    {(expandedCards.achievements ? achievements : achievements.slice(0, 4)).map(
                      (a) => (
                        <div
                          key={a.id}
                          dir={a.text_direction === "rtl" ? "rtl" : "ltr"}
                          className={a.text_direction === "rtl" ? "font-fa" : ""}
                        >
                          <p className="text-sm font-medium text-primary">{a.title}</p>
                          {a.subtitle && (
                            <p className="mt-0.5 font-mono text-xs text-info">{a.subtitle}</p>
                          )}
                          {a.description && (
                            <p className="mt-1 text-xs leading-relaxed text-muted">
                              {renderInlineLinks(a.description)}
                            </p>
                          )}
                          <EntryImageThumb
                            entry={a}
                            onOpen={(src, caption) => setLightbox({ src, caption })}
                          />
                        </div>
                      )
                    )}
                  </div>
                  {achievements.length > 4 && (
                    <button
                      type="button"
                      onClick={() => toggleCard("achievements")}
                      className="mt-4 font-mono text-xs text-accent hover:underline"
                    >
                      {expandedCards.achievements ? "Show less" : `Show all (${achievements.length})`}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        <footer
          id="contact"
          className="mt-24 flex flex-col justify-between gap-4 border-t border-white/[0.07] pt-8 text-xs text-muted sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5 font-mono">
            <BrandLogo className="h-5 w-5 shrink-0" />
            <span>
              &copy; {new Date().getFullYear()} {profile.full_name}
            </span>
          </div>
          {socialItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-4">
              <SectionBadge turtle="michelangelo" size="sm" alt="Contact" />
              {socialItems.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    className="inline-flex items-center gap-1.5 font-mono transition hover:text-primary"
                  >
                    <Icon className="h-3.5 w-3.5 text-accent" />
                    <span>{item.label}</span>
                    {item.external && <ArrowUpRight className="h-3 w-3" />}
                  </a>
                );
              })}
            </div>
          )}
        </footer>
      </main>

      <AnimatePresence>
        {lightbox && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightbox(null)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
              className="glass-panel relative z-10 max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl p-2"
            >
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="btn-press absolute right-4 top-4 z-10 rounded-full border border-white/15 bg-black/70 p-2 text-primary backdrop-blur-md hover:bg-black"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={lightbox.src}
                alt={lightbox.caption}
                className="max-h-[78vh] w-auto rounded-xl object-contain"
              />
              {lightbox.caption && (
                <p className="px-3 py-2 text-center font-mono text-xs text-muted">
                  {lightbox.caption}
                </p>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AccessRequestModal
        project={requestProject}
        socialLinks={profile.social_links}
        onClose={() => setRequestProject(null)}
      />

      <PublicCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        projects={projects}
        garagePosts={garagePosts}
        hasResume={profile.has_resume}
      />
    </div>
  );
}
