"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, FileDown } from "lucide-react";

interface ResumeDownloadButtonProps {
  hasResumeEn?: boolean;
  hasResumeFa?: boolean;
  variant?: "header" | "hero" | "footer" | "mobile";
  onSelect?: () => void;
}

export function ResumeDownloadButton({
  hasResumeEn = false,
  hasResumeFa = false,
  variant = "header",
  onSelect,
}: ResumeDownloadButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!hasResumeEn && !hasResumeFa) return null;

  const hasBoth = hasResumeEn && hasResumeFa;
  const singleHref = hasResumeEn
    ? "/api/v1/public/resume?lang=en"
    : "/api/v1/public/resume?lang=fa";

  const triggerClass =
    variant === "hero"
      ? "btn-press inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-primary hover:bg-white/[0.1]"
      : variant === "footer"
        ? "inline-flex items-center gap-1 text-accent transition hover:underline"
        : variant === "mobile"
          ? "btn-press mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-primary hover:bg-white/[0.1]"
          : "btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-primary hover:bg-white/[0.1]";

  if (!hasBoth) {
    return (
      <a
        href={singleHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onSelect}
        className={triggerClass}
      >
        <FileDown className={variant === "footer" ? "h-3 w-3" : "h-3.5 w-3.5 text-accent"} />
        <span>Resume PDF</span>
      </a>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={triggerClass}
      >
        <FileDown className={variant === "footer" ? "h-3 w-3" : "h-3.5 w-3.5 text-accent"} />
        <span>Resume PDF</span>
        <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`glass-panel absolute z-50 min-w-[185px] overflow-hidden rounded-xl p-1.5 shadow-xl ${
            variant === "footer" ? "bottom-full mb-2 left-0" : "right-0 mt-2"
          }`}
        >
          <a
            href="/api/v1/public/resume?lang=en"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setOpen(false);
              onSelect?.();
            }}
            className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-primary transition hover:bg-accent/15 hover:text-accent"
          >
            <span>English Resume</span>
            <span className="font-mono text-[10px] text-muted">EN</span>
          </a>
          <a
            href="/api/v1/public/resume?lang=fa"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setOpen(false);
              onSelect?.();
            }}
            className="font-fa flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-primary transition hover:bg-accent/15 hover:text-accent"
          >
            <span>رزومه فارسی</span>
            <span className="font-mono text-[10px] text-muted">FA</span>
          </a>
        </div>
      )}
    </div>
  );
}
