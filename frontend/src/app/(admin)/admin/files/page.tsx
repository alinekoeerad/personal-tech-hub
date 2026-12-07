"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Trash2, Upload, UserCheck, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { Dropzone } from "@/components/ui/Dropzone";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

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
  const toast = useToast();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [folderPath, setFolderPath] = useState("/");
  const [shareUserByFile, setShareUserByFile] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<FileRecord | null>(null);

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
      toast.error("Failed to load files");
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
      toast.success("File uploaded to S3/Silo.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleGrant(fileId: string) {
    const userId = shareUserByFile[fileId];
    if (!userId) return;
    try {
      await apiFetch(`/api/v1/admin/files/${fileId}/acl`, {
        method: "POST",
        body: JSON.stringify({ user_id: userId }),
      });
      toast.success("File access granted.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to grant access");
    }
  }

  async function handleRevoke(fileId: string, userId: string) {
    try {
      await apiFetch(`/api/v1/admin/files/${fileId}/acl/${userId}`, {
        method: "DELETE",
      });
      toast.info("File access revoked.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to revoke access");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/v1/admin/files/${deleteTarget.id}`, { method: "DELETE" });
      toast.success(`Deleted ${deleteTarget.display_name}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete file");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-primary">
          File Server Manager (S3 / Silo)
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Admin-only uploads with strict single-file ACL isolation.
        </p>
      </div>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <Upload className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-primary">Upload New File</h3>
        </div>

        <form onSubmit={handleUpload} className="space-y-4">
          <Dropzone
            file={selectedFile}
            onFileSelect={setSelectedFile}
            label="Drop any file here or click to browse"
            hint="Stored encrypted in Silo S3; hidden from all clients until explicitly shared"
          />

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              placeholder="/projects"
              className="input-field w-56 py-2 font-mono text-xs"
            />
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="btn-press rounded-xl bg-accent px-5 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload to S3"}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="glass-card h-24 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <FileText className="mx-auto mb-3 h-6 w-6 text-muted" />
            <p className="text-sm font-medium text-primary">No files uploaded yet</p>
            <p className="mt-1 text-xs text-muted">Upload a file above to manage ACL sharing.</p>
          </div>
        ) : (
          files.map((file) => (
            <div key={file.id} className="glass-card rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-primary">
                    {file.display_name}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                    {file.folder_path} · {formatBytes(file.size_bytes)} ·{" "}
                    {file.mime_type || "binary"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`/api/v1/files/${file.id}/download`}
                    className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-primary hover:bg-white/[0.08]"
                  >
                    <Download className="h-3.5 w-3.5 text-accent" />
                    <span>Download</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(file)}
                    className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-critical/30 bg-critical/10 px-3 py-1.5 text-xs text-critical hover:bg-critical/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-muted">Shared with:</span>
                  {file.acl && file.acl.length > 0 ? (
                    file.acl.map((entry) => (
                      <span
                        key={entry.user_id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-canvas px-2.5 py-1 font-mono text-[11px] text-primary"
                      >
                        <span>{entry.email}</span>
                        <button
                          type="button"
                          onClick={() => handleRevoke(file.id, entry.user_id)}
                          className="text-muted transition hover:text-critical"
                          aria-label={`Revoke ${entry.email}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-muted">Admin only</span>
                  )}
                </div>

                {users.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      value={shareUserByFile[file.id] || ""}
                      onChange={(e) =>
                        setShareUserByFile((prev) => ({ ...prev, [file.id]: e.target.value }))
                      }
                      className="input-field w-48 py-1.5 text-xs"
                    >
                      <option value="">Select user...</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.email}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleGrant(file.id)}
                      className="btn-press inline-flex items-center gap-1 rounded-xl border border-accent/30 bg-accent/15 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/25"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Share</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete file from S3?"
        description={`"${deleteTarget?.display_name || ""}" will be permanently removed from Silo S3 storage and all ACL grants will be lost.`}
        confirmLabel="Delete File"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
