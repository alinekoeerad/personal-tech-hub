"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, FileText, LogOut, Shield, UserCog } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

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

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6 py-12">
      <header className="mb-8 flex items-center justify-between border-b border-border pb-5">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-accent" />
          <div>
            <h1 className="text-lg font-semibold text-primary">Shared Files</h1>
            <p className="text-xs text-muted">
              Isolated read-only access — showing only files shared with you.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/portal/account"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <UserCog className="h-3.5 w-3.5" />
            <span>Account</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <section className="space-y-3">
        {loading ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-muted">
            Loading shared files...
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted">
            No files have been shared with your account yet.
          </div>
        ) : (
          files.map((file) => (
            <div
              key={file.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-canvas">
                  <FileText className="h-5 w-5 text-info" />
                </div>
                <div>
                  <p className="font-mono text-sm text-primary">{file.display_name}</p>
                  <p className="text-xs text-muted">
                    {formatBytes(file.size_bytes)} · Shared{" "}
                    {new Date(file.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <a
                href={`/api/v1/files/${file.id}/download`}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
