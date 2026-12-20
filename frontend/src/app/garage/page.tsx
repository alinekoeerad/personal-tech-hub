"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Eye, Pin, Search, Wrench } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SectionBadge } from "@/components/ui/SectionBadge";

interface GaragePost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  language: "en" | "fa";
  tags: string[];
  github_url: string;
  live_url: string;
  has_cover: boolean;
  is_pinned: boolean;
  view_count: number;
  published_at?: string;
  created_at: string;
}

export default function GarageArchivePage() {
  const [posts, setPosts] = useState<GaragePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState<"all" | "en" | "fa">("all");
  const [tagFilter, setTagFilter] = useState<string>("all");

  useEffect(() => {
    fetch("/api/v1/public/garage")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.posts) setPosts(data.posts);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of posts) {
      for (const t of p.tags || []) set.add(t);
    }
    return Array.from(set).sort();
  }, [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (langFilter !== "all" && p.language !== langFilter) return false;
      if (tagFilter !== "all" && !(p.tags || []).includes(tagFilter)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, query, langFilter, tagFilter]);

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
            href="/projects"
            className="font-mono text-xs text-muted transition hover:text-primary"
          >
            All Projects →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24 pt-12">
        <div className="space-y-4 border-b border-white/[0.08] pb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-xs text-muted">
            <Wrench className="h-3.5 w-3.5 text-accent" />
            <span>Garage · Experiments &amp; Everyday Builds</span>
          </div>

          <div className="flex items-center gap-3.5">
            <SectionBadge turtle="donatello" size="lg" alt="The Garage" />
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-primary">The Garage</h1>
              <p className="max-w-2xl text-sm text-muted">
                Weekend builds, everyday automation tools, hardware experiments, and engineering notes
                in English and Persian.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search posts or tags..."
                className="input-field py-2 pl-9 text-xs"
              />
            </div>

            <div className="inline-flex rounded-xl border border-white/10 bg-surface p-0.5 font-mono text-[11px]">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "en", label: "EN" },
                  { key: "fa", label: "فارسی" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setLangFilter(item.key)}
                  className={`rounded-lg px-3 py-1 transition ${
                    langFilter === item.key
                      ? "bg-accent/20 text-accent"
                      : "text-muted hover:text-primary"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setTagFilter("all")}
                className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                  tagFilter === "all"
                    ? "border-accent/40 bg-accent/15 text-accent"
                    : "border-white/10 bg-white/[0.03] text-muted hover:text-primary"
                }`}
              >
                All Tags
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTagFilter(tag)}
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                    tagFilter === tag
                      ? "border-accent/40 bg-accent/15 text-accent"
                      : "border-white/10 bg-white/[0.03] text-muted hover:text-primary"
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="glass-card h-56 animate-pulse rounded-2xl p-6" />
            <div className="glass-card h-56 animate-pulse rounded-2xl p-6" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card mt-8 rounded-2xl p-10 text-center text-sm text-muted">
            No Garage posts published yet.
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {filtered.map((post) => {
              const isRtl = post.language === "fa";
              const dateStr = new Date(post.published_at || post.created_at).toLocaleDateString(
                isRtl ? "fa-IR" : "en-US",
                { year: "numeric", month: "short", day: "numeric" }
              );
              return (
                <article
                  key={post.id}
                  className="glass-card group flex flex-col justify-between overflow-hidden rounded-2xl p-6"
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
                          className="h-44 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                      </Link>
                    )}

                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
                      <div className="flex items-center gap-2">
                        {post.is_pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-2 py-0.5 text-accent">
                            <Pin className="h-3 w-3" /> Pinned
                          </span>
                        )}
                        <span className="rounded-md border border-white/10 bg-canvas px-1.5 py-0.5 uppercase">
                          {post.language}
                        </span>
                        <span>{dateStr}</span>
                      </div>

                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {post.view_count}
                      </span>
                    </div>

                    <div dir={isRtl ? "rtl" : "ltr"} className={isRtl ? "font-fa" : ""}>
                      <Link
                        href={`/garage/${post.slug}`}
                        className="block text-lg font-semibold tracking-tight text-primary transition hover:text-accent"
                      >
                        {post.title}
                      </Link>
                      {post.summary && (
                        <p className="mt-2 text-sm leading-relaxed text-muted">{post.summary}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(post.tags || []).map((t) => (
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
        )}
      </main>
    </div>
  );
}
