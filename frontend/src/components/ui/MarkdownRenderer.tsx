"use client";

import { useEffect, useId, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { slugifyHeading } from "./TableOfContents";

interface MarkdownRendererProps {
  content: string;
}

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div || []), "align"],
    p: [...(defaultSchema.attributes?.p || []), "align"],
    h1: [...(defaultSchema.attributes?.h1 || []), "align"],
    h2: [...(defaultSchema.attributes?.h2 || []), "align"],
    h3: [...(defaultSchema.attributes?.h3 || []), "align"],
    img: [...(defaultSchema.attributes?.img || []), "width", "height", "align"],
  },
};

function MermaidBlock({ chart }: { chart: string }) {
  const id = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    import("mermaid")
      .then(async (mod) => {
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "strict",
          themeVariables: {
            darkMode: true,
            background: "#09090B",
            primaryColor: "#18181B",
            primaryTextColor: "#FAFAFA",
            primaryBorderColor: "#3B82F6",
            lineColor: "#71717A",
          },
        });
        const rendered = await mermaid.render(`mmd-${id}`, chart);
        if (active) setSvg(rendered.svg);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [chart, id]);

  if (failed) {
    return (
      <pre
        dir="ltr"
        className="overflow-x-auto rounded-xl border border-white/10 bg-[#070709] p-4 text-left font-mono text-xs text-muted"
      >
        {chart}
      </pre>
    );
  }

  if (!svg) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#070709] p-6 text-center font-mono text-xs text-muted">
        Rendering architecture diagram...
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      className="my-4 flex justify-center overflow-x-auto rounded-xl border border-white/10 bg-[#070709] p-5 [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

const alertStyles: Record<string, { border: string; label: string; color: string }> = {
  NOTE: { border: "border-info/40 bg-info/10", label: "Note", color: "text-info" },
  TIP: { border: "border-healthy/40 bg-healthy/10", label: "Tip", color: "text-healthy" },
  IMPORTANT: { border: "border-accent/40 bg-accent/10", label: "Important", color: "text-accent" },
  WARNING: { border: "border-warning/40 bg-warning/10", label: "Warning", color: "text-warning" },
  CAUTION: { border: "border-critical/40 bg-critical/10", label: "Caution", color: "text-critical" },
};

function extractText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: React.ReactNode } }).props;
    return extractText(props?.children);
  }
  return "";
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  if (!content.trim()) {
    return (
      <p className="text-sm text-muted">
        Detailed architecture notes for this project will be published soon.
      </p>
    );
  }

  const slugCounts = new Map<string, number>();
  const nextHeadingId = (children: React.ReactNode) => {
    const base = slugifyHeading(extractText(children));
    const seen = (slugCounts.get(base) || 0) + 1;
    slugCounts.set(base, seen);
    return seen === 1 ? base : `${base}-${seen}`;
  };

  return (
    <div className="space-y-4 text-sm leading-relaxed text-primary/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        components={{
          div: ({ children, ...props }) => {
            const align = (props as { align?: string }).align;
            return (
              <div className={align === "center" ? "my-4 flex flex-col items-center text-center" : undefined}>
                {children}
              </div>
            );
          },
          h1: ({ children, ...props }) => {
            const align = (props as { align?: string }).align;
            return (
              <h1
                className={`mt-8 border-b border-white/[0.08] pb-2 text-2xl font-semibold tracking-tight text-primary first:mt-0 ${align === "center" ? "text-center" : ""
                  }`}
              >
                {children}
              </h1>
            );
          },
          h2: ({ children }) => (
            <h2
              id={nextHeadingId(children)}
              className="mt-7 scroll-mt-24 border-b border-white/[0.06] pb-1.5 text-lg font-semibold tracking-tight text-primary"
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              id={nextHeadingId(children)}
              className="mt-5 scroll-mt-24 text-base font-semibold text-primary"
            >
              {children}
            </h3>
          ),
          p: ({ children, ...props }) => {
            const align = (props as { align?: string }).align;
            return (
              <p
                className={`leading-7 text-muted ${align === "center" ? "flex flex-wrap items-center justify-center gap-2 text-center" : ""
                  }`}
              >
                {children}
              </p>
            );
          },
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent underline decoration-accent/40 underline-offset-4 transition hover:decoration-accent"
            >
              {children}
            </a>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 ps-6 text-muted">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 ps-6 text-muted">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => {
            const rawText = extractText(children).trim();
            const match = rawText.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
            if (match) {
              const kind = match[1].toUpperCase();
              const style = alertStyles[kind] || alertStyles.NOTE;
              return (
                <div className={`my-4 rounded-xl border px-4 py-3 text-xs leading-relaxed ${style.border}`}>
                  <p className={`mb-1 font-mono text-[11px] font-semibold uppercase ${style.color}`}>
                    {style.label}
                  </p>
                  <div className="text-primary/90 [&_p]:text-primary/90">{children}</div>
                </div>
              );
            }
            return (
              <blockquote className="border-s-2 border-accent/60 bg-white/[0.02] py-1 ps-4 text-muted italic">
                {children}
              </blockquote>
            );
          },
          code: ({ className, children, ...props }) => {
            const isMermaid = className?.includes("language-mermaid");
            if (isMermaid) {
              return <MermaidBlock chart={String(children).replace(/\n$/, "")} />;
            }
            const isBlock = Boolean(className);
            if (isBlock) {
              return (
                <code className={`font-mono text-xs text-primary ${className || ""}`} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code
                dir="ltr"
                className="rounded-md border border-white/10 bg-canvas px-1.5 py-0.5 font-mono text-xs text-info [unicode-bidi:isolate]"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => {
            const text = extractText(children);
            if (
              children &&
              typeof children === "object" &&
              "type" in children &&
              (children as { props?: { className?: string } }).props?.className?.includes("language-mermaid")
            ) {
              return <>{children}</>;
            }
            if (text.trimStart().startsWith("flowchart ") || text.trimStart().startsWith("sequenceDiagram")) {
              return <MermaidBlock chart={text.replace(/\n$/, "")} />;
            }
            return (
              <pre
                dir="ltr"
                className="overflow-x-auto rounded-xl border border-white/10 bg-[#070709] p-4 text-left font-mono text-xs leading-relaxed"
              >
                {children}
              </pre>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-start text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-white/10 bg-white/[0.03] text-primary">
              {children}
            </thead>
          ),
          th: ({ children }) => <th className="px-3.5 py-2.5 font-semibold">{children}</th>,
          td: ({ children }) => (
            <td className="border-t border-white/[0.06] px-3.5 py-2.5 text-muted">{children}</td>
          ),
          img: ({ src, alt, width }) => {
            const url = typeof src === "string" ? src : "";
            const isBadge = url.includes("shields.io") || url.includes("badge");
            if (isBadge) {
              return (
                <img
                  src={url}
                  alt={alt || "badge"}
                  className="inline-block h-6 w-auto rounded"
                />
              );
            }
            return (
              <img
                src={url}
                alt={alt || "Project image"}
                style={width ? { width: Number(width) || undefined } : undefined}
                className="my-3 max-h-[460px] max-w-full rounded-xl border border-white/10 bg-canvas object-contain"
              />
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
