"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Cpu, Globe, KeyRound, Search } from "lucide-react";
import { AccessRequestModal } from "@/components/ui/AccessRequestModal";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SectionBadge } from "@/components/ui/SectionBadge";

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

export default function ProjectsArchivePage() {
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedTech, setSelectedTech] = useState<string>("all");
  const [requestProject, setRequestProject] = useState<PublicProject | null>(null);

  useEffect(() => {
    fetch("/api/v1/public/portfolio")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setProjects(data.projects || []);
        setSocialLinks(data.profile?.social_links || {});
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const allTechs = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      for (const t of p.tech_stack || []) set.add(t);
    }
    return Array.from(set).sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedTech !== "all" && !(p.tech_stack || []).includes(selectedTech)) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.tech_stack || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [projects, query, selectedTech]);

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-mono text-xs text-muted transition hover:text-primary"
          >
            <BrandLogo className="h-6 w-6 shrink-0" />
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          <Link
            href="/garage"
            className="font-mono text-xs text-muted transition hover:text-primary"
          >
            Garage →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24 pt-12">
        <div className="space-y-3 border-b border-white/[0.08] pb-6">
          <div className="flex items-center gap-3.5">
            <SectionBadge turtle="raphael" size="lg" alt="All Projects" />
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-primary">All Projects</h1>
              <p className="text-sm text-muted">
                Full archive of engineering systems, commercial builds, and case studies.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects or technologies..."
                className="input-field py-2 pl-9 text-xs"
              />
            </div>

            {allTechs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTech("all")}
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                    selectedTech === "all"
                      ? "border-accent/40 bg-accent/15 text-accent"
                      : "border-white/10 bg-white/[0.03] text-muted hover:text-primary"
                  }`}
                >
                  All
                </button>
                {allTechs.map((tech) => (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => setSelectedTech(tech)}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                      selectedTech === tech
                        ? "border-accent/40 bg-accent/15 text-accent"
                        : "border-white/10 bg-white/[0.03] text-muted hover:text-primary"
                    }`}
                  >
                    {tech}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="glass-card h-56 animate-pulse rounded-2xl p-6" />
            <div className="glass-card h-56 animate-pulse rounded-2xl p-6" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card mt-8 rounded-2xl p-10 text-center text-sm text-muted">
            No projects match your current filter.
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {filtered.map((project) => {
              const preview = project.media?.[0];
              return (
                <article
                  key={project.id}
                  className="glass-card group flex flex-col justify-between rounded-2xl p-6"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-canvas/80">
                        <Cpu className="h-4 w-4 text-accent" />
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
                        className="block text-lg font-semibold tracking-tight text-primary transition hover:text-accent"
                      >
                        {project.name}
                      </Link>
                      <p className="mt-2 text-sm leading-relaxed text-muted">
                        {project.description}
                      </p>
                    </div>

                    {preview && preview.media_type === "image" && (
                      <Link
                        href={`/projects/${project.slug}`}
                        className="mt-4 block overflow-hidden rounded-xl border border-white/10 bg-canvas"
                      >
                        <img
                          src={`/api/v1/public/media/${preview.id}`}
                          alt={preview.caption || project.name}
                          loading="lazy"
                          className="max-h-52 w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                        />
                      </Link>
                    )}
                  </div>

                  <div className="mt-6 space-y-4 pt-2">
                    {project.tech_stack.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {project.tech_stack.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-lg border border-white/[0.08] bg-canvas/80 px-2.5 py-1 font-mono text-[11px] text-muted"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {project.live_url && (
                          <a
                            href={project.live_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-press inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[11px] text-primary hover:border-white/30"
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
      </main>

      <AccessRequestModal
        project={requestProject}
        socialLinks={socialLinks}
        onClose={() => setRequestProject(null)}
      />
    </div>
  );
}
