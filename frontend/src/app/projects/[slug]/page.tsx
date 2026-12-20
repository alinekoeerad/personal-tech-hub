"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowUpRight, Cpu, Globe, KeyRound, Maximize2, X } from "lucide-react";
import { AccessRequestModal } from "@/components/ui/AccessRequestModal";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { ReadingProgress } from "@/components/ui/ReadingProgress";
import { SectionBadge } from "@/components/ui/SectionBadge";
import { extractHeadings, TableOfContents } from "@/components/ui/TableOfContents";

interface MediaItem {
  id: string;
  media_type: "image" | "video";
  caption: string;
}

interface ProjectDetail {
  id: string;
  slug: string;
  name: string;
  description: string;
  content_markdown: string;
  content_source: string;
  github_synced_at?: string;
  tech_stack: string[];
  github_url: string;
  live_url?: string;
  live_url_label?: string;
  allow_access_request?: boolean;
  access_request_label?: string;
  text_direction?: "ltr" | "rtl";
  media: MediaItem[];
}

export default function PublicProjectCaseStudyPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/v1/public/projects/${encodeURIComponent(slug)}`)
      .then((r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((data) => setProject(data.project))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const headings = useMemo(
    () => extractHeadings(project?.content_markdown || ""),
    [project?.content_markdown]
  );
  const hasToc = headings.length >= 2;

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <ReadingProgress />
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs text-muted transition hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Portfolio</span>
          </Link>

          <div className="flex items-center gap-2.5">
            {project?.live_url && (
              <a
                href={project.live_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 font-mono text-xs text-primary hover:bg-white/[0.1]"
              >
                <Globe className="h-3.5 w-3.5 text-info" />
                <span>{project.live_url_label || "Live Demo"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            {project?.allow_access_request && (
              <button
                type="button"
                onClick={() => setRequestOpen(true)}
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/15 px-3.5 py-1.5 font-mono text-xs text-accent hover:bg-accent/25"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{project.access_request_label || "Request Demo Access"}</span>
              </button>
            )}
            {project?.github_url && (
              <a
                href={project.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 font-mono text-xs text-primary hover:bg-white/[0.1]"
              >
                <span>View on GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-accent" />
              </a>
            )}
          </div>
        </div>
      </header>

      <main className={`mx-auto px-6 pb-24 pt-12 ${hasToc ? "max-w-4xl xl:max-w-6xl" : "max-w-4xl"}`}>
        {loading ? (
          <div className="glass-card h-64 animate-pulse rounded-2xl p-8" />
        ) : notFound || !project ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <Cpu className="mx-auto mb-3 h-7 w-7 text-muted" />
            <h1 className="text-lg font-semibold text-primary">Project Not Found</h1>
            <p className="mt-1 text-xs text-muted">
              This case study is unavailable or not published yet.
            </p>
            <Link
              href="/"
              className="btn-press mt-5 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return Home</span>
            </Link>
          </div>
        ) : (
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", duration: 0.38, bounce: 0 }}
            className="space-y-10"
          >
            <header className="space-y-4 border-b border-white/[0.08] pb-8">
              <div className="flex items-center gap-3">
                <SectionBadge turtle="raphael" size="md" alt="Case Study" />
                <span className="font-mono text-xs text-muted">Engineering Case Study</span>
              </div>

              <h1 className="text-3xl font-semibold tracking-[-0.025em] text-primary sm:text-4xl">
                {project.name}
              </h1>

              {project.description && (
                <p
                  dir={project.text_direction === "rtl" ? "rtl" : "ltr"}
                  className={`max-w-2xl text-base leading-relaxed text-muted ${project.text_direction === "rtl" ? "font-fa" : ""
                    }`}
                >
                  {project.description}
                </p>
              )}

              {project.tech_stack.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {project.tech_stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-lg border border-white/[0.08] bg-surface px-2.5 py-1 font-mono text-xs text-muted"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              )}
            </header>

            {project.media && project.media.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
                  Screenshots &amp; Demos
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {project.media.map((m) =>
                    m.media_type === "video" ? (
                      <div key={m.id} className="glass-card overflow-hidden rounded-2xl p-2">
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full rounded-xl bg-canvas"
                          src={`/api/v1/public/media/${m.id}`}
                        />
                        {m.caption && (
                          <p className="px-2 py-2 font-mono text-[11px] text-muted">{m.caption}</p>
                        )}
                      </div>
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
                        className="glass-card card-raphael group relative overflow-hidden rounded-2xl p-2 text-left"
                      >
                        <div className="relative overflow-hidden rounded-xl">
                          <img
                            src={`/api/v1/public/media/${m.id}`}
                            alt={m.caption || project.name}
                            className="h-56 w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-lg border border-white/15 bg-black/60 p-1.5 text-primary opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                            <Maximize2 className="h-3.5 w-3.5" />
                          </span>
                        </div>
                        {m.caption && (
                          <p className="px-2 py-2 font-mono text-[11px] text-muted">{m.caption}</p>
                        )}
                      </button>
                    )
                  )}
                </div>
              </section>
            )}

            <div
              className={
                hasToc
                  ? "xl:grid xl:grid-cols-[minmax(0,1fr)_240px] xl:items-start xl:gap-8"
                  : undefined
              }
            >
              <section
                dir={project.text_direction === "rtl" ? "rtl" : "ltr"}
                className={`glass-card rounded-2xl p-6 sm:p-8 ${project.text_direction === "rtl" ? "font-fa" : ""
                  }`}
              >
                <MarkdownRenderer content={project.content_markdown} />
              </section>
              {hasToc && (
                <TableOfContents
                  headings={headings}
                  direction={project.text_direction || "ltr"}
                />
              )}
            </div>
          </motion.article>
        )}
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
        project={requestOpen && project ? project : null}
        onClose={() => setRequestOpen(false)}
      />
    </div>
  );
}
