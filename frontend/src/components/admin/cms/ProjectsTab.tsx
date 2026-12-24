"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ExternalLink,
  FileUp,
  GitBranch,
  Image as ImageIcon,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { useToast } from "@/components/ui/ToastProvider";
import { AdminProject } from "./types";

interface ProjectsTabProps {
  projects: AdminProject[];
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  onReload: (preserveProjectId?: string) => Promise<void>;
}

export function ProjectsTab({
  projects,
  selectedProjectId,
  onSelectProject,
  onReload,
}: ProjectsTabProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projGithub, setProjGithub] = useState("");
  const [projLiveUrl, setProjLiveUrl] = useState("");
  const [projLiveLabel, setProjLiveLabel] = useState("Live Demo");
  const [projAllowReq, setProjAllowReq] = useState(false);
  const [projReqLabel, setProjReqLabel] = useState("Request Demo Access");
  const [projStack, setProjStack] = useState("");
  const [projShow, setProjShow] = useState(false);
  const [projFeatured, setProjFeatured] = useState(true);
  const [projDirection, setProjDirection] = useState<"ltr" | "rtl">("ltr");
  const [projMarkdown, setProjMarkdown] = useState("");
  const [projSource, setProjSource] = useState("manual");
  const [projSyncedAt, setProjSyncedAt] = useState<string | undefined>(undefined);
  const [mdMode, setMdMode] = useState<"write" | "preview">("write");
  const [importing, setImporting] = useState(false);
  const [savingProject, setSavingProject] = useState(false);

  const [mediaQueue, setMediaQueue] = useState<File[]>([]);
  const [mediaCaption, setMediaCaption] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaEdits, setMediaEdits] = useState<
    Record<string, { caption: string; sort_order: number }>
  >({});

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const lastLoadedIdRef = useRef<string>("");

  useEffect(() => {
    if (!currentProject) return;
    if (lastLoadedIdRef.current !== currentProject.id) {
      lastLoadedIdRef.current = currentProject.id;
      setProjDesc(currentProject.description || "");
      setProjGithub(currentProject.github_url || "");
      setProjLiveUrl(currentProject.live_url || "");
      setProjLiveLabel(currentProject.live_url_label || "Live Demo");
      setProjAllowReq(Boolean(currentProject.allow_access_request));
      setProjReqLabel(currentProject.access_request_label || "Request Demo Access");
      setProjStack((currentProject.tech_stack || []).join(", "));
      setProjShow(Boolean(currentProject.show_in_portfolio));
      setProjFeatured(currentProject.is_featured !== false);
      setProjDirection(currentProject.text_direction === "rtl" ? "rtl" : "ltr");
      setProjMarkdown(currentProject.content_markdown || "");
      setProjSource(currentProject.content_source || "manual");
      setProjSyncedAt(currentProject.github_synced_at);
    }
    const nextEdits: Record<string, { caption: string; sort_order: number }> = {};
    for (const m of currentProject.media || []) {
      nextEdits[m.id] = { caption: m.caption || "", sort_order: m.sort_order ?? 0 };
    }
    setMediaEdits(nextEdits);
  }, [currentProject]);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.tech_stack || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [projects, query]);

  async function handleImportGitHub() {
    if (!selectedProjectId) return;
    if (!projGithub.trim()) {
      toast.error("Enter a GitHub repository URL first.");
      return;
    }
    setImporting(true);
    try {
      const res = await apiFetch<{
        github_url: string;
        description: string;
        tech_stack: string[];
        content_markdown: string;
        content_source: string;
        github_synced_at: string;
      }>(`/api/v1/admin/content/projects/${selectedProjectId}/import-github`, {
        method: "POST",
        body: JSON.stringify({ github_url: projGithub.trim() }),
      });
      setProjGithub(res.github_url);
      if (res.description) setProjDesc(res.description);
      if (res.tech_stack?.length) setProjStack(res.tech_stack.join(", "));
      setProjMarkdown(res.content_markdown);
      setProjSource(res.content_source);
      setProjSyncedAt(res.github_synced_at);
      toast.success("README & metadata imported from GitHub.");
      await onReload(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "GitHub import failed");
    } finally {
      setImporting(false);
    }
  }

  async function handleSaveProject(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId) return;
    setSavingProject(true);
    try {
      const stackArr = projStack
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await apiFetch(`/api/v1/admin/content/projects/${selectedProjectId}`, {
        method: "PUT",
        body: JSON.stringify({
          description: projDesc,
          github_url: projGithub,
          live_url: projLiveUrl,
          live_url_label: projLiveLabel,
          allow_access_request: projAllowReq,
          access_request_label: projReqLabel,
          is_featured: projFeatured,
          text_direction: projDirection,
          tech_stack: stackArr,
          content_markdown: projMarkdown,
          content_source: projSource,
          show_in_portfolio: projShow,
        }),
      });
      toast.success("Project page saved.");
      await onReload(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save project page");
    } finally {
      setSavingProject(false);
    }
  }

  async function uploadMedia(e: FormEvent) {
    e.preventDefault();
    if (mediaQueue.length === 0 || !selectedProjectId) return;
    setUploadingMedia(true);
    let uploaded = 0;
    try {
      for (const file of mediaQueue) {
        const form = new FormData();
        form.append("file", file);
        form.append("caption", mediaQueue.length === 1 ? mediaCaption : "");
        const res = await fetch(`/api/v1/admin/content/projects/${selectedProjectId}/media`, {
          method: "POST",
          credentials: "include",
          body: form,
        });
        if (!res.ok) {
          toast.error(`Upload failed for ${file.name}`);
          break;
        }
        uploaded++;
      }
      if (uploaded > 0) {
        setMediaQueue([]);
        setMediaCaption("");
        toast.success(`Uploaded ${uploaded} gallery item${uploaded > 1 ? "s" : ""}.`);
        await onReload(selectedProjectId);
      }
    } finally {
      setUploadingMedia(false);
    }
  }

  async function saveMediaMeta(mediaId: string) {
    const edit = mediaEdits[mediaId];
    if (!edit) return;
    try {
      await apiFetch(`/api/v1/admin/content/media/${mediaId}`, {
        method: "PATCH",
        body: JSON.stringify({
          caption: edit.caption,
          sort_order: Number(edit.sort_order) || 0,
        }),
      });
      toast.success("Gallery item updated.");
      await onReload(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update media item");
    }
  }

  async function deleteMedia(mediaId: string) {
    await apiFetch(`/api/v1/admin/content/media/${mediaId}`, { method: "DELETE" });
    toast.info("Media item deleted.");
    await onReload(selectedProjectId);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
      {/* Left Master List */}
      <aside className="admin-card space-y-3 rounded-2xl p-4 lg:sticky lg:top-20">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects..."
            className="input-field py-2 pl-9 text-xs"
          />
        </div>

        <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
          {filteredProjects.map((p) => {
            const active = p.id === selectedProjectId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProject(p.id)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-accent/40 bg-accent/10 text-primary"
                    : "border-transparent bg-canvas/50 text-muted hover:border-border hover:text-primary"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">{p.name}</span>
                  {p.show_in_portfolio && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-healthy" title="Public" />
                  )}
                </div>
                <p className="mt-0.5 truncate font-mono text-[10px] text-muted">/{p.slug}</p>
              </button>
            );
          })}
          {filteredProjects.length === 0 && (
            <p className="py-4 text-center text-xs text-muted">No matching projects.</p>
          )}
        </div>
      </aside>

      {/* Right Detail Editor */}
      <div className="space-y-6">
        <section className="admin-card space-y-5 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h3 className="text-base font-semibold text-primary">
                {currentProject ? currentProject.name : "Select a Project"}
              </h3>
              {projSyncedAt && (
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  GitHub synced: {new Date(projSyncedAt).toLocaleString()}
                </p>
              )}
            </div>

            {currentProject && (
              <a
                href={`/projects/${currentProject.slug}`}
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary hover:bg-elevated"
              >
                <span>Preview Page</span>
                <ExternalLink className="h-3.5 w-3.5 text-accent" />
              </a>
            )}
          </div>

          <form onSubmit={handleSaveProject} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">
                  GitHub Repository URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={projGithub}
                    onChange={(e) => setProjGithub(e.target.value)}
                    placeholder="https://github.com/username/repo"
                    className="input-field font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={importing || !projGithub.trim()}
                    onClick={handleImportGitHub}
                    className="btn-press inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
                  >
                    {importing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <GitBranch className="h-3.5 w-3.5" />
                    )}
                    <span>{importing ? "Importing..." : "Import README"}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">
                  Tech Stack (comma-separated)
                </label>
                <input
                  type="text"
                  value={projStack}
                  onChange={(e) => setProjStack(e.target.value)}
                  placeholder="Go, Next.js, Qdrant, Docker"
                  className="input-field font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted">Short Summary</label>
              <input
                type="text"
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                dir={projDirection}
                placeholder="Concise 1-2 sentence overview for portfolio cards"
                className={`input-field ${projDirection === "rtl" ? "font-fa" : ""}`}
              />
            </div>

            <div className="grid gap-4 rounded-xl border border-border bg-canvas/50 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">
                  Live Website / Demo URL (optional)
                </label>
                <input
                  type="url"
                  value={projLiveUrl}
                  onChange={(e) => setProjLiveUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="input-field font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">Live Button Label</label>
                <input
                  type="text"
                  value={projLiveLabel}
                  onChange={(e) => setProjLiveLabel(e.target.value)}
                  placeholder="Live Demo"
                  className="input-field"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-primary">
                <input
                  type="checkbox"
                  checked={projAllowReq}
                  onChange={(e) => setProjAllowReq(e.target.checked)}
                />
                <span>Allow visitors to request demo/admin access</span>
              </label>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">
                  Access Request Button Label
                </label>
                <input
                  type="text"
                  value={projReqLabel}
                  onChange={(e) => setProjReqLabel(e.target.value)}
                  disabled={!projAllowReq}
                  placeholder="Request Demo Access"
                  className="input-field disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-primary">
                <input
                  type="checkbox"
                  checked={projShow}
                  onChange={(e) => setProjShow(e.target.checked)}
                />
                <span>Show dedicated page in Public Portfolio</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-primary">
                <input
                  type="checkbox"
                  checked={projFeatured}
                  onChange={(e) => setProjFeatured(e.target.checked)}
                />
                <span>Featured on Home (Selected Works)</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-muted">
                  Case Study Content (Markdown)
                </label>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setProjDirection("ltr")}
                      className={`rounded-md px-2.5 py-0.5 ${
                        projDirection === "ltr" ? "bg-elevated text-primary" : "text-muted"
                      }`}
                    >
                      LTR
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjDirection("rtl")}
                      className={`rounded-md px-2.5 py-0.5 ${
                        projDirection === "rtl" ? "bg-elevated text-primary" : "text-muted"
                      }`}
                    >
                      RTL
                    </button>
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setMdMode("write")}
                      className={`rounded-md px-2.5 py-1 ${
                        mdMode === "write" ? "bg-elevated text-primary" : "text-muted"
                      }`}
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setMdMode("preview")}
                      className={`rounded-md px-2.5 py-1 ${
                        mdMode === "preview" ? "bg-elevated text-primary" : "text-muted"
                      }`}
                    >
                      Preview
                    </button>
                  </div>
                </div>
              </div>

              {mdMode === "write" ? (
                <textarea
                  rows={12}
                  value={projMarkdown}
                  onChange={(e) => {
                    setProjMarkdown(e.target.value);
                    setProjSource("manual");
                  }}
                  dir={projDirection}
                  placeholder="# Architecture Overview&#10;Write Markdown or click Import README above..."
                  className={`input-field py-3 text-xs leading-relaxed ${
                    projDirection === "rtl" ? "font-fa" : "font-mono"
                  }`}
                />
              ) : (
                <div
                  dir={projDirection}
                  className={`min-h-[260px] rounded-xl border border-border bg-canvas p-5 ${
                    projDirection === "rtl" ? "font-fa" : ""
                  }`}
                >
                  <MarkdownRenderer content={projMarkdown} />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={savingProject}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{savingProject ? "Saving..." : "Save Project Page"}</span>
            </button>
          </form>
        </section>

        <form onSubmit={uploadMedia} className="admin-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">
                Project Media Gallery (Images &amp; Videos)
              </h3>
            </div>
            {currentProject && (
              <span className="font-mono text-xs text-muted">
                {currentProject.media.length} item{currentProject.media.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = Array.from(e.dataTransfer.files || []);
              if (dropped.length > 0) setMediaQueue((prev) => [...prev, ...dropped]);
            }}
            className="rounded-xl border border-dashed border-border bg-canvas/70 p-4 text-center transition hover:border-accent/40"
          >
            <label className="flex cursor-pointer flex-col items-center gap-1.5">
              <FileUp className="h-5 w-5 text-accent" />
              <span className="text-xs font-medium text-primary">
                Drop multiple images or videos here, or click to select
              </span>
              <span className="text-[11px] text-muted">
                Displayed in /projects/[slug] gallery and portfolio card preview
              </span>
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const selected = Array.from(e.target.files || []);
                  if (selected.length > 0) setMediaQueue((prev) => [...prev, ...selected]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {mediaQueue.length > 0 && (
            <div className="space-y-3 rounded-xl border border-border bg-canvas/60 p-3.5">
              <div className="flex flex-wrap gap-2">
                {mediaQueue.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-2.5 py-1 font-mono text-[11px] text-primary"
                  >
                    <span className="max-w-[180px] truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => setMediaQueue((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-muted hover:text-critical"
                      aria-label={`Remove ${f.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              {mediaQueue.length === 1 && (
                <input
                  type="text"
                  value={mediaCaption}
                  onChange={(e) => setMediaCaption(e.target.value)}
                  placeholder="Caption (optional)"
                  className="input-field"
                />
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={mediaQueue.length === 0 || uploadingMedia}
            className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {uploadingMedia
              ? "Uploading..."
              : `Upload ${mediaQueue.length > 0 ? mediaQueue.length : ""} Media`}
          </button>

          {currentProject && currentProject.media.length > 0 && (
            <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
              {currentProject.media.map((m) => {
                const edit = mediaEdits[m.id] || {
                  caption: m.caption || "",
                  sort_order: m.sort_order ?? 0,
                };
                return (
                  <div
                    key={m.id}
                    className="space-y-3 rounded-xl border border-border bg-canvas p-3 text-xs"
                  >
                    <div className="overflow-hidden rounded-lg border border-border bg-surface">
                      {m.media_type === "video" ? (
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          className="h-44 w-full bg-black object-contain"
                          src={`/api/v1/public/media/${m.id}`}
                        />
                      ) : (
                        <img
                          src={`/api/v1/public/media/${m.id}`}
                          alt={m.caption || "Project media"}
                          className="h-44 w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={edit.caption}
                        onChange={(e) =>
                          setMediaEdits((prev) => ({
                            ...prev,
                            [m.id]: { ...edit, caption: e.target.value },
                          }))
                        }
                        placeholder="Caption"
                        className="input-field flex-1 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        value={edit.sort_order}
                        onChange={(e) =>
                          setMediaEdits((prev) => ({
                            ...prev,
                            [m.id]: { ...edit, sort_order: Number(e.target.value) },
                          }))
                        }
                        title="Sort order"
                        className="input-field w-16 py-1.5 font-mono text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase text-info">
                        {m.media_type}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveMediaMeta(m.id)}
                          className="btn-press inline-flex items-center gap-1 rounded-lg border border-accent/30 bg-accent/15 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/25"
                        >
                          <Save className="h-3 w-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMedia(m.id)}
                          className="rounded-lg border border-critical/30 bg-critical/10 p-1.5 text-critical hover:bg-critical/20"
                          aria-label="Delete media"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
