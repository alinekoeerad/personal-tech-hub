"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Download, FolderPlus, Trash2, Upload, UserCheck, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface ACLEntry {
  user_id: string;
  email: string;
}

interface FileRecord {
  id: string;
  display_name: string;
  folder_path: string;
  size_bytes: number;
  mime_type: string;
  created_at: string;
  acl?: ACLEntry[];
}

interface UserOption {
  id: string;
  email: string;
  role: "admin" | "user";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminFilesPage() {
  const router = useRouter();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [folderPath, setFolderPath] = useState("/");
  const [shareUserByFile, setShareUserByFile] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    try {
      const [filesRes, usersRes] = await Promise.all([
        apiFetch<{ files: FileRecord[] }>("/api/v1/admin/files"),
        apiFetch<{ users: UserOption[] }>("/api/v1/admin/users"),
      ]);
      setFiles(filesRes.files);
      setUsers(usersRes.users.filter((u) => u.role !== "admin"));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
        return;
      }
      setError("Failed to load files");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!selectedFile) return;
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", selectedFile);
      form.append("folder_path", folderPath || "/");

      const res = await fetch("/api/v1/admin/files/upload", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Upload failed");
      }
      setSelectedFile(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleGrant(fileId: string) {
    const userId = shareUserByFile[fileId];
    if (!userId) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/files/${fileId}/acl`, {
        method: "POST",
        body: JSON.stringify({ user_id: userId }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to grant access");
    }
  }

  async function handleRevoke(fileId: string, userId: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/files/${fileId}/acl/${userId}`, {
        method: "DELETE",
      });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke access");
    }
  }

  async function handleDelete(fileId: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/files/${fileId}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete file");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin</span>
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-primary">File Server Manager (S3 / Silo)</h1>
            <p className="text-xs text-muted">
              Admin-only upload. Clients see strictly the file(s) assigned to them.
            </p>
          </div>
        </div>
      </header>

      {error && (
        <div className="mb-6 rounded-lg border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
          {error}
        </div>
      )}

      <section className="mb-8 rounded-xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <Upload className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-medium text-primary">Upload New File</h2>
        </div>

        <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-3">
          <input
            type="file"
            required
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary file:mr-3 file:rounded file:border-0 file:bg-elevated file:px-2.5 file:py-1 file:text-xs file:text-primary"
          />
          <div className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2">
            <FolderPlus className="h-4 w-4 text-muted" />
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              placeholder="/clients/acme-web"
              className="w-full bg-transparent font-mono text-xs text-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            {uploading ? "Uploading..." : "Upload to Storage"}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-elevated/60 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">File</th>
              <th className="px-4 py-3 font-medium">Folder</th>
              <th className="px-4 py-3 font-medium">Size</th>
              <th className="px-4 py-3 font-medium">Shared With (Single-File ACL)</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-xs text-muted">
                  Loading files...
                </td>
              </tr>
            ) : files.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted">
                  No files uploaded yet.
                </td>
              </tr>
            ) : (
              files.map((f) => (
                <tr key={f.id} className="hover:bg-elevated/40">
                  <td className="px-4 py-3 font-mono text-xs text-primary">{f.display_name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{f.folder_path}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {formatBytes(f.size_bytes)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(f.acl || []).map((entry) => (
                        <span
                          key={entry.user_id}
                          className="inline-flex items-center gap-1 rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-info"
                        >
                          <UserCheck className="h-3 w-3" />
                          {entry.email}
                          <button
                            type="button"
                            onClick={() => handleRevoke(f.id, entry.user_id)}
                            className="ml-0.5 text-muted hover:text-critical"
                            title="Revoke access"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      {users.length > 0 && (
                        <div className="inline-flex items-center gap-1">
                          <select
                            value={shareUserByFile[f.id] || ""}
                            onChange={(e) =>
                              setShareUserByFile({ ...shareUserByFile, [f.id]: e.target.value })
                            }
                            className="rounded border border-border bg-canvas px-2 py-1 text-[11px] text-primary focus:outline-none"
                          >
                            <option value="">Share with user...</option>
                            {users.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.email}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleGrant(f.id)}
                            className="rounded border border-border bg-elevated px-2 py-1 text-[11px] text-primary hover:bg-border/60"
                          >
                            Grant
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <a
                        href={`/api/v1/files/${f.id}/download`}
                        className="inline-flex items-center gap-1 rounded border border-border bg-canvas px-2.5 py-1 text-xs text-muted hover:text-primary"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDelete(f.id)}
                        className="inline-flex items-center gap-1 rounded border border-critical/40 bg-critical/10 px-2.5 py-1 text-xs text-critical hover:bg-critical/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
