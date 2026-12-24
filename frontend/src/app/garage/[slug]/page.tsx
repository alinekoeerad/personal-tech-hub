"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Eye,
  FileDown,
  Globe,
  Maximize2,
  Pin,
  Wrench,
  X,
} from "lucide-react";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { PublicFooter } from "@/components/ui/PublicFooter";
import { PublicHeader } from "@/components/ui/PublicHeader";
import { ReadingProgress } from "@/components/ui/ReadingProgress";
import { extractHeadings, TableOfContents } from "@/components/ui/TableOfContents";

interface GarageMedia {
  id: string;
  media_type: "image" | "video" | "file";
  caption: string;
  filename?: string;
  size_bytes?: number;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface GaragePostDetail {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content_markdown: string;
  language: "en" | "fa";
  tags: string[];
  github_url: string;
  live_url: string;
  has_cover: boolean;
  is_pinned: boolean;
  view_count: number;
  published_at?: string;
  created_at: string;
  media?: GarageMedia[];
}

function estimateReadMinutes(md: string): number {
  const words = md.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export default function GaragePostPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [post, setPost] = useState<GaragePostDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/v1/public/garage/${encodeURIComponent(slug)}`)
      .then((r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((data) => setPost(data.post))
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

  const isRtl = post?.language === "fa";
  const headings = useMemo(
    () => extractHeadings(post?.content_markdown || ""),
    [post?.content_markdown]
  );
  const hasToc = headings.length >= 2;

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <ReadingProgress />
      <PublicHeader />

      <main className={`mx-auto px-6 pb-24 pt-10 ${hasToc ? "max-w-4xl xl:max-w-6xl" : "max-w-4xl"}`}>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/garage"
            className="inline-flex items-center gap-2 font-mono text-xs text-muted transition hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Garage</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            {post?.live_url && (
              <a
                href={post.live_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 font-mono text-xs text-primary hover:bg-white/[0.1]"
              >
                <Globe className="h-3.5 w-3.5 text-info" />
                <span>Live Demo</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            {post?.github_url && (
              <a
                href={post.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 font-mono text-xs text-primary hover:bg-white/[0.1]"
              >
                <span>GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-accent" />
              </a>
            )}
          </div>
        </div>
        {loading ? (
          <div className="glass-card h-64 animate-pulse rounded-2xl p-8" />
        ) : notFound || !post ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <Wrench className="mx-auto mb-3 h-7 w-7 text-muted" />
            <h1 className="text-lg font-semibold text-primary">Post Not Found</h1>
            <p className="mt-1 text-xs text-muted">
              This Garage post is unavailable or still in draft.
            </p>
            <Link
              href="/garage"
              className="btn-press mt-5 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Garage</span>
            </Link>
          </div>
        ) : (
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", duration: 0.38, bounce: 0 }}
            dir={isRtl ? "rtl" : "ltr"}
            className={`space-y-8 ${isRtl ? "font-fa" : ""}`}
          >
            <header className="space-y-4 border-b border-white/[0.08] pb-8">
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
                <span className="text-[11px] uppercase tracking-widest text-accent">
                  The Garage
                </span>
                {post.is_pinned && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-2.5 py-0.5 text-accent">
                    <Pin className="h-3 w-3" /> Pinned
                  </span>
                )}
                <span>
                  {new Date(post.published_at || post.created_at).toLocaleDateString(
                    isRtl ? "fa-IR" : "en-US",
                    { year: "numeric", month: "long", day: "numeric" }
                  )}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {estimateReadMinutes(post.content_markdown)} min read
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {post.view_count}
                </span>
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                {post.title}
              </h1>

              {post.summary && (
                <p className="max-w-2xl text-base leading-relaxed text-muted">{post.summary}</p>
              )}

              {post.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-white/[0.08] bg-surface px-2.5 py-1 font-mono text-xs text-muted"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </header>

            {post.has_cover && (
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: `/api/v1/public/garage/${post.id}/cover`,
                    caption: post.title,
                  })
                }
                className="block w-full overflow-hidden rounded-2xl border border-white/10 bg-surface"
              >
                <img
                  src={`/api/v1/public/garage/${post.id}/cover`}
                  alt={post.title}
                  className="max-h-[420px] w-full object-cover"
                />
              </button>
            )}

            <div
              className={
                hasToc
                  ? "xl:grid xl:grid-cols-[minmax(0,1fr)_240px] xl:items-start xl:gap-8"
                  : undefined
              }
            >
              <section className="glass-card rounded-2xl p-6 sm:p-8">
                <MarkdownRenderer content={post.content_markdown} />
              </section>
              {hasToc && (
                <TableOfContents
                  headings={headings}
                  direction={isRtl ? "rtl" : "ltr"}
                />
              )}
            </div>

            {post.media && post.media.some((m) => m.media_type === "file") && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
                  Downloads
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {post.media
                    .filter((m) => m.media_type === "file")
                    .map((m) => (
                      <a
                        key={m.id}
                        href={`/api/v1/public/garage-media/${m.id}`}
                        download={m.filename || undefined}
                        className="glass-card btn-press flex items-center justify-between gap-3 rounded-2xl p-4 hover:border-accent/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
                            <FileDown className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-mono text-xs font-medium text-primary">
                              {m.filename || m.caption || "Download attachment"}
                            </p>
                            {m.size_bytes ? (
                              <p className="font-mono text-[11px] text-muted">
                                {formatBytes(m.size_bytes)}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-accent" />
                      </a>
                    ))}
                </div>
              </section>
            )}

            {post.media && post.media.some((m) => m.media_type !== "file") && (
              <section className="space-y-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
                  Gallery
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {post.media
                    .filter((m) => m.media_type !== "file")
                    .map((m) =>
                      m.media_type === "video" ? (
                        <div key={m.id} className="glass-card overflow-hidden rounded-2xl p-2">
                          <video
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full rounded-xl bg-canvas"
                            src={`/api/v1/public/garage-media/${m.id}`}
                          />
                          {m.caption && (
                            <p className="px-2 py-2 font-mono text-[11px] text-muted">
                              {m.caption}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: `/api/v1/public/garage-media/${m.id}`,
                              caption: m.caption || post.title,
                            })
                          }
                          className="glass-card card-interactive group relative overflow-hidden rounded-2xl p-2 text-left"
                        >
                          <div className="relative overflow-hidden rounded-xl">
                            <img
                              src={`/api/v1/public/garage-media/${m.id}`}
                              alt={m.caption || post.title}
                              loading="lazy"
                              className="h-56 w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-lg border border-white/15 bg-black/60 p-1.5 text-primary opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                              <Maximize2 className="h-3.5 w-3.5" />
                            </span>
                          </div>
                          {m.caption && (
                            <p className="px-2 py-2 font-mono text-[11px] text-muted">
                              {m.caption}
                            </p>
                          )}
                        </button>
                      )
                    )}
                </div>
              </section>
            )}
          </motion.article>
        )}
      </main>

      <PublicFooter />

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
    </div>
  );
}
