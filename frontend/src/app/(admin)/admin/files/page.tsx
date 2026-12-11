"use client";

import { useCallback, useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Shield, Trash2, Upload, UserCheck, UserPlus, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/Drawer";
import { Dropzone } from "@/components/ui/Dropzone";
import { StatusPill } from "@/components/ui/StatusPill";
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
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<FileRecord | null>(null);

  // ACL Drawer state
  const [aclFileId, setAclFileId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [showInlineCreateUser, setShowInlineCreateUser] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [creatingUser, setCreatingUser] = useState(false);

  const loadData = useCallback(async () => {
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
  }, [router, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeAclFile = files.find((f) => f.id === aclFileId) || null;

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

  async function handleGrant(fileId: string, userId = selectedUserId) {
    if (!userId) return;
    try {
      await apiFetch(`/api/v1/admin/files/${fileId}/acl`, {
        method: "POST",
        body: JSON.stringify({ user_id: userId }),
      });
      setSelectedUserId("");
      toast.success("File access granted.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to grant access");
    }
  }

  async function handleCreateUserAndGrant(e: FormEvent) {
    e.preventDefault();
    if (!activeAclFile) return;
    setCreatingUser(true);
    try {
      const created = await apiFetch<{ user: { id: string; email: string } }>("/api/v1/admin/users", {
        method: "POST",
        body: JSON.stringify({ email: newUserEmail, password: newUserPassword }),
      });
      await apiFetch(`/api/v1/admin/files/${activeAclFile.id}/acl`, {
        method: "POST",
        body: JSON.stringify({ user_id: created.user.id }),
      });
      setNewUserEmail("");
      setNewUserPassword("");
      setShowInlineCreateUser(false);
      toast.success(`Created ${created.user.email} and granted file access.`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to onboard user");
    } finally {
      setCreatingUser(false);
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

      <section className="admin-card rounded-2xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <Upload className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-primary">Upload New File</h3>
        </div>

        <form onSubmit={handleUpload} className="space-y-3">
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

      {loading ? (
        <div className="admin-card h-48 animate-pulse rounded-2xl" />
      ) : files.length === 0 ? (
        <div className="admin-card rounded-2xl p-10 text-center">
          <FileText className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium text-primary">No files uploaded yet</p>
          <p className="mt-1 text-xs text-muted">Upload a file above to manage ACL sharing.</p>
        </div>
      ) : (
        <section className="admin-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-elevated/70 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">File</th>
                  <th className="px-4 py-3 font-medium">Size</th>
                  <th className="px-4 py-3 font-medium">Access</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {files.map((file) => {
                  const shareCount = file.acl?.length ?? 0;
                  return (
                    <tr key={file.id} className="transition hover:bg-elevated/40">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-primary">{file.display_name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          {file.folder_path} · {file.mime_type || "binary"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-muted">
                        {formatBytes(file.size_bytes)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill
                          label={shareCount > 0 ? `${shareCount} Client(s)` : "Admin Only"}
                          variant={shareCount > 0 ? "info" : "neutral"}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAclFileId(file.id);
                              setShowInlineCreateUser(false);
                              setSelectedUserId("");
                            }}
                            className="btn-press inline-flex items-center gap-1 rounded-lg border border-accent/30 bg-accent/15 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/25"
                          >
                            <Shield className="h-3 w-3" />
                            <span>Manage ACL</span>
                          </button>
                          <a
                            href={`/api/v1/files/${file.id}/download`}
                            className="btn-press inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-primary hover:bg-elevated"
                          >
                            <Download className="h-3 w-3 text-accent" />
                            <span>Download</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(file)}
                            className="btn-press inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-[11px] text-critical hover:bg-critical/20"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Manage File ACL Slide-Over Drawer */}
      <Drawer
        open={Boolean(activeAclFile)}
        onClose={() => setAclFileId(null)}
        title="Manage File Access (ACL)"
        subtitle={activeAclFile?.display_name}
      >
        {activeAclFile && (
          <div className="space-y-6">
            <div>
              <h3 className="mb-2.5 text-xs font-semibold text-primary">
                Currently Shared With
              </h3>
              {activeAclFile.acl && activeAclFile.acl.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {activeAclFile.acl.map((entry) => (
                    <span
                      key={entry.user_id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 font-mono text-xs text-primary"
                    >
                      <span>{entry.email}</span>
                      <button
                        type="button"
                        onClick={() => handleRevoke(activeAclFile.id, entry.user_id)}
                        className="text-muted transition hover:text-critical"
                        aria-label={`Revoke ${entry.email}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-border bg-canvas/60 px-3.5 py-3 text-xs text-muted">
                  Admin only — no clients have access to this file yet.
                </p>
              )}
            </div>

            <div className="border-t border-white/[0.08] pt-5">
              <h3 className="mb-2.5 text-xs font-semibold text-primary">
                Grant Access to Existing User
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="input-field py-2 text-xs"
                >
                  <option value="">Select client account...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedUserId}
                  onClick={() => handleGrant(activeAclFile.id)}
                  className="btn-press inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Grant</span>
                </button>
              </div>
            </div>

            <div className="border-t border-white/[0.08] pt-5">
              <button
                type="button"
                onClick={() => setShowInlineCreateUser((v) => !v)}
                className="btn-press inline-flex items-center gap-1.5 font-mono text-xs text-accent hover:underline"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>
                  {showInlineCreateUser
                    ? "Hide quick user onboarding"
                    : "+ Create User & Grant Access"}
                </span>
              </button>

              {showInlineCreateUser && (
                <form
                  onSubmit={handleCreateUserAndGrant}
                  className="mt-4 space-y-3 rounded-xl border border-border bg-canvas/80 p-4"
                >
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-muted">
                      Client Email
                    </label>
                    <input
                      type="email"
                      required
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="client@company.com"
                      className="input-field py-2 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-muted">
                      Initial Password (min 10 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={10}
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="input-field py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="btn-press w-full rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
                  >
                    {creatingUser ? "Creating & Sharing..." : "Create User & Grant Access"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </Drawer>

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
