"use client";

import { useEffect, useState } from "react";

export interface HeadingItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function slugifyHeading(text: string): string {
  const normalized = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
  return normalized || "section";
}

function cleanHeadingDisplay(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .replace(/\s*#+\s*$/, "")
    .trim();
}

export function extractHeadings(markdown: string): HeadingItem[] {
  if (!markdown) return [];
  const lines = markdown.split(/\r?\n/);
  const headings: HeadingItem[] = [];
  const counts = new Map<string, number>();
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = trimmed.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;

    const level = match[1].length as 2 | 3;
    const text = cleanHeadingDisplay(match[2]);
    if (!text) continue;

    const base = slugifyHeading(text);
    const seen = (counts.get(base) || 0) + 1;
    counts.set(base, seen);
    const id = seen === 1 ? base : `${base}-${seen}`;

    headings.push({ id, text, level });
  }

  return headings;
}

interface TableOfContentsProps {
  headings: HeadingItem[];
  direction?: "ltr" | "rtl";
}

export function TableOfContents({ headings, direction = "ltr" }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id || "");

  useEffect(() => {
    if (headings.length < 2) return;
    setActiveId(headings[0]?.id || "");

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-80px 0px -65% 0px", threshold: 0.1 }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 2) return null;

  const isRtl = direction === "rtl";

  return (
    <aside
      dir={direction}
      aria-label={isRtl ? "در این صفحه" : "On this page"}
      className={`sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto rounded-2xl border border-white/[0.07] bg-surface/75 p-4 backdrop-blur-md xl:block ${
        isRtl ? "font-fa" : ""
      }`}
    >
      <p className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
        {isRtl ? "در این صفحه" : "On this page"}
      </p>
      <nav className="space-y-1">
        {headings.map((h) => {
          const isActive = activeId === h.id;
          return (
            <a
              key={h.id}
              href={`#${h.id}`}
              onClick={() => setActiveId(h.id)}
              className={`block rounded-lg px-2.5 py-1.5 text-xs leading-snug transition ${
                h.level === 3 ? "ps-5" : ""
              } ${
                isActive
                  ? "bg-accent/10 font-medium text-accent"
                  : "text-muted hover:bg-white/[0.04] hover:text-primary"
              }`}
            >
              {h.text}
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
