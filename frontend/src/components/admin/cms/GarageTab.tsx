"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Copy, ExternalLink, Eye, Pin, Plus, Save, Search, Trash2, Wrench } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { Dropzone } from "@/components/ui/Dropzone";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { useToast } from "@/components/ui/ToastProvider";
import { AdminGaragePost, GarageMediaItem } from "./types";

interface GarageTabProps {
  garagePosts: AdminGaragePost[];
  selectedGarageId: string;
  onSelectGarageId: (id: string) => void;
  onReload: (preserveGarageId?: string) => Promise<void>;
}

export function GarageTab({
  garagePosts,
  selectedGarageId,
  onSelectGarageId,
  onReload,
}: GarageTabProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [gTitle, setGTitle] = useState("");
  const [gSlug, setGSlug] = useState("");
  const [gLang, setGLang] = useState<"en" | "fa">("en");
  const [gTags, setGTags] = useState("");
  const [gSummary, setGSummary] = useState("");
  const [gGithub, setGGithub] = useState("");
  const [gLive, setGLive] = useState("");
  const [gPublished, setGPublished] = useState(false);
  const [gPinned, setGPinned] = useState(false);
  const [gMarkdown, setGMarkdown] = useState("");
  const [gMdMode, setGMdMode] = useState<"write" | "preview">("write");
  const [savingGarage, setSavingGarage] = useState(false);
  const [gCoverFile, setGCoverFile] = useState<File | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [gCoverBust, setGCoverBust] = useState(() => Date.now());
  const [gMediaFile, setGMediaFile] = useState<File | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [gMediaCaption, setGMediaCaption] = useState("");

  const currentGaragePost = garagePosts.find((p) => p.id === selectedGarageId);
  const lastLoadedIdRef = useRef<string>("__init__");

  useEffect(() => {
    if (lastLoadedIdRef.current === selectedGarageId) return;
    lastLoadedIdRef.current = selectedGarageId;

    if (!currentGaragePost) {
      setGTitle("");
      setGSlug("");
      setGLang("en");
      setGTags("");
      setGSummary("");
      setGGithub("");
      setGLive("");
      setGPublished(false);
      setGPinned(false);
      setGMarkdown("");
      return;
    }
    setGTitle(currentGaragePost.title || "");
    setGSlug(currentGaragePost.slug || "");
    setGLang(currentGaragePost.language === "fa" ? "fa" : "en");
    setGTags((currentGaragePost.tags || []).join(", "));
    setGSummary(currentGaragePost.summary || "");
    setGGithub(currentGaragePost.github_url || "");
    setGLive(currentGaragePost.live_url || "");
    setGPublished(Boolean(currentGaragePost.is_published));
    setGPinned(Boolean(currentGaragePost.is_pinned));
    setGMarkdown(currentGaragePost.content_markdown || "");
  }, [selectedGarageId, currentGaragePost]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return garagePosts;
    return garagePosts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [garagePosts, query]);

  async function handleSaveGaragePost(e: FormEvent) {
    e.preventDefault();
    if (!gTitle.trim()) return;
    setSavingGarage(true);
    try {
      const tagsArr = gTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const payload = {
        slug: gSlug.trim(),
        title: gTitle.trim(),
        summary: gSummary.trim(),
        content_markdown: gMarkdown,
        language: gLang,
        tags: tagsArr,
        github_url: gGithub.trim(),
        live_url: gLive.trim(),
        is_published: gPublished,
        is_pinned: gPinned,
      };
      if (selectedGarageId) {
        const res = await apiFetch<{ slug: string }>(
          `/api/v1/admin/content/garage/${selectedGarageId}`,
          { method: "PUT", body: JSON.stringify(payload) }
        );
        setGSlug(res.slug);
        toast.success("Garage post updated.");
        await onReload(selectedGarageId);
      } else {
        const res = await apiFetch<{ id: string; slug: string }>("/api/v1/admin/content/garage", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onSelectGarageId(res.id);
        setGSlug(res.slug);
        toast.success("Garage post created.");
        await onReload(res.id);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save Garage post");
    } finally {
      setSavingGarage(false);
    }
  }

  async function handleDeleteGaragePost() {
    if (!selectedGarageId) return;
    await apiFetch(`/api/v1/admin/content/garage/${selectedGarageId}`, { method: "DELETE" });
    toast.info("Garage post deleted.");
    onSelectGarageId("");
    await onReload("");
  }

  async function uploadGarageCover(e: FormEvent) {
    e.preventDefault();
    if (!gCoverFile || !selectedGarageId || uploadingCover) return;
    setUploadingCover(true);
    try {
      const form = new FormData();
      form.append("file", gCoverFile);
      const res = await fetch(`/api/v1/admin/content/garage/${selectedGarageId}/cover`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        toast.error("Cover upload failed");
        return;
      }
      setGCoverFile(null);
      setGCoverBust(Date.now());
      toast.success("Cover image uploaded.");
      await onReload(selectedGarageId);
    } finally {
      setUploadingCover(false);
    }
  }

  async function deleteGarageCover() {
    if (!selectedGarageId) return;
    await apiFetch(`/api/v1/admin/content/garage/${selectedGarageId}/cover`, {
      method: "DELETE",
    });
    toast.info("Cover removed.");
    await onReload(selectedGarageId);
  }

  async function uploadGarageMedia(e: FormEvent) {
    e.preventDefault();
    if (!gMediaFile || !selectedGarageId || uploadingMedia) return;
    setUploadingMedia(true);
    try {
      const form = new FormData();
      form.append("file", gMediaFile);
      form.append("caption", gMediaCaption);
      const res = await fetch(`/api/v1/admin/content/garage/${selectedGarageId}/media`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        toast.error("Media upload failed");
        return;
      }
      setGMediaFile(null);
      setGMediaCaption("");
      toast.success("Inline media uploaded.");
      await onReload(selectedGarageId);
    } finally {
      setUploadingMedia(false);
    }
  }

  async function deleteGarageMedia(mediaId: string) {
    await apiFetch(`/api/v1/admin/content/garage-media/${mediaId}`, { method: "DELETE" });
    toast.info("Media item deleted.");
    await onReload(selectedGarageId);
  }

  async function copyGarageMarkdown(item: GarageMediaItem) {
    const url = `/api/v1/public/garage-media/${item.id}`;
    const snippet =
      item.media_type === "image"
        ? `![${item.caption || "image"}](${url})`
        : item.media_type === "file"
          ? `[Download ${item.filename || item.caption || "file"}](${url})`
          : `[${item.caption || "Watch video"}](${url})`;
    try {
      await navigator.clipboard.writeText(snippet);
      toast.success("Markdown snippet copied.");
    } catch {
      toast.error("Failed to copy snippet.");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start">
      {/* Left Master List */}
      <aside className="admin-card space-y-3 rounded-2xl p-4 lg:sticky lg:top-20">
        <button
          type="button"
          onClick={() => onSelectGarageId("")}
          className="btn-press flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-medium text-white hover:bg-accent/90"
        >
          <Plus className="h-3.5 w-3.5" /> New Garage Post
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search posts..."
            className="input-field py-2 pl-9 text-xs"
          />
        </div>

        <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
          {filteredPosts.map((p) => {
            const active = p.id === selectedGarageId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectGarageId(p.id)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-accent/40 bg-accent/10 text-primary"
                    : "border-transparent bg-canvas/50 text-muted hover:border-border hover:text-primary"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">{p.title}</span>
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      p.is_published ? "bg-healthy" : "bg-warning"
                    }`}
                    title={p.is_published ? "Published" : "Draft"}
                  />
                </div>
                <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-muted">
                  <span className="uppercase">{p.language}</span>
                  <span>·</span>
                  <span>{p.view_count} views</span>
                  {p.is_pinned && <Pin className="h-2.5 w-2.5 text-accent" />}
                </div>
              </button>
            );
          })}
          {filteredPosts.length === 0 && (
            <p className="py-4 text-center text-xs text-muted">No matching posts.</p>
          )}
        </div>
      </aside>

      {/* Right Detail Editor */}
      <div className="space-y-6">
        <section className="admin-card space-y-5 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-accent" />
              <h3 className="text-base font-semibold text-primary">
                {selectedGarageId ? "Edit Garage Post" : "Create New Garage Post"}
              </h3>
            </div>

            {currentGaragePost && (
              <div className="flex items-center gap-3 font-mono text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" /> {currentGaragePost.view_count} views
                </span>
                {currentGaragePost.is_published && (
                  <a
                    href={`/garage/${currentGaragePost.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press inline-flex items-center gap-1 rounded-xl border border-border bg-canvas px-3 py-1.5 text-primary hover:bg-elevated"
                  >
                    <span>View Post</span>
                    <ExternalLink className="h-3.5 w-3.5 text-accent" />
                  </a>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSaveGaragePost} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">Post Title</label>
                <input
                  type="text"
                  required
                  value={gTitle}
                  onChange={(e) => setGTitle(e.target.value)}
                  dir={gLang === "fa" ? "rtl" : "ltr"}
                  placeholder="My weekend automation script..."
                  className={`input-field ${gLang === "fa" ? "font-fa" : ""}`}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  URL Slug (auto-generated if empty)
                </label>
                <input
                  type="text"
                  value={gSlug}
                  onChange={(e) => setGSlug(e.target.value)}
                  placeholder="weekend-automation-script"
                  className="input-field font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">Language</label>
                <select
                  value={gLang}
                  onChange={(e) => setGLang(e.target.value as "en" | "fa")}
                  className="input-field"
                >
                  <option value="en">English (LTR)</option>
                  <option value="fa">فارسی (RTL)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={gTags}
                  onChange={(e) => setGTags(e.target.value)}
                  placeholder="Fun, CLI, AI Experiment"
                  className="input-field font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Short Summary</label>
              <input
                type="text"
                value={gSummary}
                onChange={(e) => setGSummary(e.target.value)}
                dir={gLang === "fa" ? "rtl" : "ltr"}
                placeholder="1-2 sentence overview shown on Garage cards"
                className={`input-field ${gLang === "fa" ? "font-fa" : ""}`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  GitHub URL (optional)
                </label>
                <input
                  type="url"
                  value={gGithub}
                  onChange={(e) => setGGithub(e.target.value)}
                  placeholder="https://github.com/..."
                  className="input-field font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Live Demo URL (optional)
                </label>
                <input
                  type="url"
                  value={gLive}
                  onChange={(e) => setGLive(e.target.value)}
                  placeholder="https://..."
                  className="input-field font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-primary">
                <input
                  type="checkbox"
                  checked={gPublished}
                  onChange={(e) => setGPublished(e.target.checked)}
                />
                <span>Published (visible on /garage and homepage)</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-primary">
                <input
                  type="checkbox"
                  checked={gPinned}
                  onChange={(e) => setGPinned(e.target.checked)}
                />
                <Pin className="h-3.5 w-3.5 text-accent" />
                <span>Pin to Top</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted">Content (Markdown)</label>
                <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setGMdMode("write")}
                    className={`rounded-md px-2.5 py-1 ${
                      gMdMode === "write" ? "bg-elevated text-primary" : "text-muted"
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setGMdMode("preview")}
                    className={`rounded-md px-2.5 py-1 ${
                      gMdMode === "preview" ? "bg-elevated text-primary" : "text-muted"
                    }`}
                  >
                    Preview
                  </button>
                </div>
              </div>

              {gMdMode === "write" ? (
                <textarea
                  rows={12}
                  value={gMarkdown}
                  onChange={(e) => setGMarkdown(e.target.value)}
                  dir={gLang === "fa" ? "rtl" : "ltr"}
                  placeholder="Write your Garage post in Markdown..."
                  className={`input-field py-3 text-xs leading-relaxed ${
                    gLang === "fa" ? "font-fa" : "font-mono"
                  }`}
                />
              ) : (
                <div
                  dir={gLang === "fa" ? "rtl" : "ltr"}
                  className={`min-h-[260px] rounded-xl border border-border bg-canvas p-5 ${
                    gLang === "fa" ? "font-fa" : ""
                  }`}
                >
                  <MarkdownRenderer content={gMarkdown} />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={savingGarage}
                className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>
                  {savingGarage
                    ? "Saving..."
                    : selectedGarageId
                      ? "Save Garage Post"
                      : "Create Garage Post"}
                </span>
              </button>

              {selectedGarageId && (
                <button
                  type="button"
                  onClick={handleDeleteGaragePost}
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-critical/30 bg-critical/10 px-3.5 py-2 text-xs font-medium text-critical hover:bg-critical/20"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Post
                </button>
              )}
            </div>
          </form>
        </section>

        {selectedGarageId && (
          <div className="grid gap-6 md:grid-cols-2">
            <form onSubmit={uploadGarageCover} className="admin-card space-y-4 rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-primary">Cover Image</h3>
                {currentGaragePost?.has_cover && (
                  <button
                    type="button"
                    onClick={deleteGarageCover}
                    className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-xs text-critical hover:bg-critical/20"
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                )}
              </div>

              {currentGaragePost?.has_cover && (
                <img
                  src={`/api/v1/public/garage/${currentGaragePost.id}/cover?t=${gCoverBust}`}
                  alt={currentGaragePost.title}
                  className="h-36 w-full rounded-xl border border-border object-cover"
                />
              )}

              <Dropzone
                file={gCoverFile}
                onFileSelect={setGCoverFile}
                accept="image/*"
                label="Drop cover image here"
                hint="Shown on Garage cards and post header"
              />
              <button
                type="submit"
                disabled={!gCoverFile || uploadingCover}
                className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
              >
                {uploadingCover ? "Uploading..." : "Upload Cover"}
              </button>
            </form>

            <form onSubmit={uploadGarageMedia} className="admin-card space-y-4 rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-primary">
                Attachments &amp; Inline Media (Copy Markdown)
              </h3>
              <input
                type="text"
                value={gMediaCaption}
                onChange={(e) => setGMediaCaption(e.target.value)}
                placeholder="Caption (optional)"
                className="input-field"
              />
              <Dropzone
                file={gMediaFile}
                onFileSelect={setGMediaFile}
                label="Drop image, video, or any file (.circ, .zip, .pdf)"
                hint="Images/videos appear in Gallery; other files appear in Downloads"
              />
              <button
                type="submit"
                disabled={!gMediaFile || uploadingMedia}
                className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
              >
                {uploadingMedia ? "Uploading..." : "Upload Inline Media"}
              </button>

              {currentGaragePost && currentGaragePost.media?.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  {currentGaragePost.media.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {m.media_type === "image" && (
                          <img
                            src={`/api/v1/public/garage-media/${m.id}`}
                            alt={m.caption || "media"}
                            className="h-9 w-12 shrink-0 rounded object-cover"
                          />
                        )}
                        <span className="truncate text-primary">
                          {m.filename || m.caption || m.media_type}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyGarageMarkdown(m)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-elevated px-2 py-1 font-mono text-[10px] text-accent hover:border-accent/40"
                        >
                          <Copy className="h-3 w-3" /> Copy MD
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteGarageMedia(m.id)}
                          className="text-muted hover:text-critical"
                          aria-label="Delete inline media"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
