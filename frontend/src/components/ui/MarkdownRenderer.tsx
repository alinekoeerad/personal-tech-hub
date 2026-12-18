"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  if (!content.trim()) {
    return (
      <p className="text-sm text-muted">
        Detailed architecture notes for this project will be published soon.
      </p>
    );
  }

  return (
    <div className="space-y-4 text-sm leading-relaxed text-primary/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-8 border-b border-white/[0.08] pb-2 text-2xl font-semibold tracking-tight text-primary first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-7 border-b border-white/[0.06] pb-1.5 text-lg font-semibold tracking-tight text-primary">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-5 text-base font-semibold text-primary">{children}</h3>
          ),
          p: ({ children }) => <p className="leading-7 text-muted">{children}</p>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline decoration-accent/40 underline-offset-4 transition hover:decoration-accent"
            >
              {children}
            </a>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-6 text-muted">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-6 text-muted">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-accent/60 bg-white/[0.02] py-1 pl-4 text-muted italic">
              {children}
            </blockquote>
          ),
          code: ({ className, children, ...props }) => {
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
                className="rounded-md border border-white/10 bg-canvas px-1.5 py-0.5 font-mono text-xs text-info"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#070709] p-4 font-mono text-xs leading-relaxed">
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">{children}</table>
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
          img: ({ src, alt }) => (
            <img
              src={src || ""}
              alt={alt || "Project diagram"}
              className="my-4 max-h-[460px] w-auto rounded-xl border border-white/10 bg-canvas object-contain"
            />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
