"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Shield } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { StatusPill } from "@/components/ui/StatusPill";

interface SharedFile {
  id: string;
  display_name: string;
  size_bytes: number;
  mime_type: string;
  created_at: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SharedFilesPortalPage() {
  const router = useRouter();
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ files: SharedFile[] }>("/api/v1/files")
      .then((res) => setFiles(res.files))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-primary">Shared Files</h1>
            <p className="text-xs text-muted">
              Isolated read-only access — showing only files explicitly shared with your account.
            </p>
          </div>
        </div>
        <StatusPill label={`${files.length} Files`} variant="neutral" />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass-card h-20 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <FileText className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium text-primary">No shared files</p>
          <p className="mt-1 text-xs text-muted">
            No files have been shared with your account yet.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {files.map((file) => (
            <div
              key={file.id}
              className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-canvas">
                  <FileText className="h-4 w-4 text-accent" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-primary">{file.display_name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                    {formatBytes(file.size_bytes)} · {file.mime_type || "application/octet-stream"}
                  </p>
                </div>
              </div>

              <a
                href={`/api/v1/files/${file.id}/download`}
                className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
