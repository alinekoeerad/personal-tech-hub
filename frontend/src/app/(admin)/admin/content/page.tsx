"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ExternalLink,
  FileUp,
  GitBranch,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { Dropzone } from "@/components/ui/Dropzone";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { useToast } from "@/components/ui/ToastProvider";

interface Entry {
  id: string;
  entry_type: "experience" | "education" | "skill" | "achievement";
  title: string;
  subtitle: string;
  description: string;
}

interface MediaItem {
  id: string;
  service_id: string;
  media_type: "image" | "video";
  caption: string;
}

interface AdminProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  content_markdown: string;
  content_source: string;
  github_synced_at?: string;
  show_in_portfolio: boolean;
  tech_stack: string[];
  github_url: string;
  media: MediaItem[];
}

const cmsTabs = [
  { key: "profile", label: "Profile & Resume" },
  { key: "entries", label: "Experience & Skills" },
  { key: "media", label: "Project Pages & Media" },
] as const;

export default function AdminContentCMSPage() {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<(typeof cmsTabs)[number]["key"]>("profile");
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [github, setGithub] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [entries, setEntries] = useState<Entry[]>([]);
  const [entryType, setEntryType] = useState<
    "experience" | "education" | "skill" | "achievement"
  >("experience");
  const [entryTitle, setEntryTitle] = useState("");
  const [entrySubtitle, setEntrySubtitle] = useState("");
  const [entryDesc, setEntryDesc] = useState("");

  // Project Pages & Media state
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projGithub, setProjGithub] = useState("");
  const [projStack, setProjStack] = useState("");
  const [projShow, setProjShow] = useState(false);
  const [projMarkdown, setProjMarkdown] = useState("");
  const [projSource, setProjSource] = useState("manual");
  const [projSyncedAt, setProjSyncedAt] = useState<string | undefined>(undefined);
  const [mdMode, setMdMode] = useState<"write" | "preview">("write");
  const [importing, setImporting] = useState(false);
  const [savingProject, setSavingProject] = useState(false);

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaCaption, setMediaCaption] = useState("");

  function syncFormFromProject(proj: AdminProject | undefined) {
    if (!proj) return;
    setProjDesc(proj.description || "");
    setProjGithub(proj.github_url || "");
    setProjStack((proj.tech_stack || []).join(", "));
    setProjShow(Boolean(proj.show_in_portfolio));
    setProjMarkdown(proj.content_markdown || "");
    setProjSource(proj.content_source || "manual");
    setProjSyncedAt(proj.github_synced_at);
  }

  async function loadAll(preserveSelectedId?: string) {
    try {
      const [pubRes, projRes] = await Promise.all([
        apiFetch<{
          profile: {
            full_name: string;
            headline: string;
            bio_markdown: string;
            social_links: Record<string, string>;
          };
          entries: Entry[];
        }>("/api/v1/public/portfolio"),
        apiFetch<{ projects: AdminProject[] }>("/api/v1/admin/content/projects"),
      ]);
      setFullName(pubRes.profile.full_name);
      setHeadline(pubRes.profile.headline);
      setBio(pubRes.profile.bio_markdown);
      setGithub(pubRes.profile.social_links?.github || "");
      setEntries(pubRes.entries || []);

      const list = projRes.projects || [];
      setProjects(list);
      const targetId = preserveSelectedId || selectedProjectId || list[0]?.id || "";
      if (targetId) {
        setSelectedProjectId(targetId);
        syncFormFromProject(list.find((p) => p.id === targetId) || list[0]);
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
      }
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const currentProject = projects.find((p) => p.id === selectedProjectId);

  function handleSelectProject(id: string) {
    setSelectedProjectId(id);
    syncFormFromProject(projects.find((p) => p.id === id));
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/admin/content/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          headline,
          bio_markdown: bio,
          social_links: { github },
        }),
      });
      toast.success("Portfolio profile updated.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save profile");
    }
  }

  async function uploadResume(e: FormEvent) {
    e.preventDefault();
    if (!resumeFile) return;
    const form = new FormData();
    form.append("file", resumeFile);
    const res = await fetch("/api/v1/admin/content/resume", {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      toast.error("Resume upload failed");
      return;
    }
    setResumeFile(null);
    toast.success("Resume PDF uploaded to S3/Silo.");
  }

  async function addEntry(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/admin/content/entries", {
        method: "POST",
        body: JSON.stringify({
          entry_type: entryType,
          title: entryTitle,
          subtitle: entrySubtitle,
          description: entryDesc,
          sort_order: 0,
        }),
      });
      setEntryTitle("");
      setEntrySubtitle("");
      setEntryDesc("");
      toast.success("Entry added to portfolio.");
      await loadAll(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add entry");
    }
  }

  async function deleteEntry(id: string) {
    await apiFetch(`/api/v1/admin/content/entries/${id}`, { method: "DELETE" });
    toast.info("Entry removed.");
    await loadAll(selectedProjectId);
  }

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
      await loadAll(selectedProjectId);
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
          tech_stack: stackArr,
          content_markdown: projMarkdown,
          content_source: projSource,
          show_in_portfolio: projShow,
        }),
      });
      toast.success("Project page saved.");
      await loadAll(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save project page");
    } finally {
      setSavingProject(false);
    }
  }

  async function uploadMedia(e: FormEvent) {
    e.preventDefault();
    if (!mediaFile || !selectedProjectId) return;
    const form = new FormData();
    form.append("file", mediaFile);
    form.append("caption", mediaCaption);
    const res = await fetch(`/api/v1/admin/content/projects/${selectedProjectId}/media`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      toast.error("Media upload failed");
      return;
    }
    setMediaFile(null);
    setMediaCaption("");
    toast.success("Project screenshot/video uploaded.");
    await loadAll(selectedProjectId);
  }

  async function deleteMedia(mediaId: string) {
    await apiFetch(`/api/v1/admin/content/media/${mediaId}`, { method: "DELETE" });
    toast.info("Media item deleted.");
    await loadAll(selectedProjectId);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-primary">
          Content &amp; Portfolio CMS
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Manage your public English Stealth Portfolio, project case studies, GitHub README sync,
          and media galleries.
        </p>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.07] bg-surface/80 p-1">
        {cmsTabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`relative rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                active ? "text-primary" : "text-muted hover:text-primary"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="cms-tab-pill"
                  transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.08]"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "profile" && (
        <div className="space-y-6">
          <form onSubmit={saveProfile} className="admin-card space-y-4 rounded-2xl p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="input-field py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Bio</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="input-field py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">GitHub URL</label>
              <input
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                className="input-field py-2 font-mono text-xs"
              />
            </div>

            <button
              type="submit"
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              <Save className="h-3.5 w-3.5" /> Save Profile
            </button>
          </form>

          <form onSubmit={uploadResume} className="admin-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">Upload Resume PDF</h3>
            </div>
            <Dropzone
              file={resumeFile}
              onFileSelect={setResumeFile}
              accept="application/pdf"
              label="Drop your Resume PDF here or click to browse"
              hint="Served publicly from /api/v1/public/resume when uploaded"
            />
            <button
              type="submit"
              disabled={!resumeFile}
              className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
            >
              Upload Resume PDF
            </button>
          </form>
        </div>
      )}

      {tab === "entries" && (
        <div className="space-y-6">
          <form onSubmit={addEntry} className="admin-card grid gap-3 rounded-2xl p-6 sm:grid-cols-2">
            <select
              value={entryType}
              onChange={(e) =>
                setEntryType(
                  e.target.value as "experience" | "education" | "skill" | "achievement"
                )
              }
              className="input-field py-2 text-xs"
            >
              <option value="experience">Experience</option>
              <option value="skill">Skill Group</option>
              <option value="education">Education</option>
              <option value="achievement">Achievement</option>
            </select>
            <input
              type="text"
              required
              value={entryTitle}
              onChange={(e) => setEntryTitle(e.target.value)}
              placeholder="Title (e.g. Senior Backend Engineer)"
              className="input-field py-2 text-xs"
            />
            <input
              type="text"
              value={entrySubtitle}
              onChange={(e) => setEntrySubtitle(e.target.value)}
              placeholder="Subtitle / Dates (e.g. 2023 - Present)"
              className="input-field py-2 text-xs"
            />
            <input
              type="text"
              value={entryDesc}
              onChange={(e) => setEntryDesc(e.target.value)}
              placeholder="Description or comma-separated skills"
              className="input-field py-2 text-xs"
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
              >
                <Plus className="h-3.5 w-3.5" /> Add Entry
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {entries.map((en) => (
              <div
                key={en.id}
                className="admin-card flex items-center justify-between rounded-2xl px-5 py-3.5 text-xs"
              >
                <div>
                  <span className="mr-2.5 rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[10px] text-info">
                    {en.entry_type}
                  </span>
                  <span className="font-semibold text-primary">{en.title}</span>
                  {en.subtitle && <span className="ml-2 text-muted">({en.subtitle})</span>}
                </div>
                <button
                  type="button"
                  onClick={() => deleteEntry(en.id)}
                  className="text-muted transition hover:text-critical"
                  aria-label={`Delete ${en.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "media" && (
        <div className="space-y-6">
          <section className="admin-card space-y-5 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <select
                  value={selectedProjectId}
                  onChange={(e) => handleSelectProject(e.target.value)}
                  className="input-field w-64 py-2 text-xs font-medium"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (/{p.slug})
                    </option>
                  ))}
                </select>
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

              {projSyncedAt && (
                <span className="font-mono text-[11px] text-muted">
                  GitHub synced: {new Date(projSyncedAt).toLocaleString()}
                </span>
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
                      className="input-field py-2 font-mono text-xs"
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
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">Short Summary</label>
                <input
                  type="text"
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="Concise 1-2 sentence overview for portfolio cards"
                  className="input-field py-2 text-xs"
                />
              </div>

              <label className="flex items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-primary">
                <input
                  type="checkbox"
                  checked={projShow}
                  onChange={(e) => setProjShow(e.target.checked)}
                />
                <span>
                  Show dedicated page in Public Portfolio (keeps live app access rules separate)
                </span>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted">
                    Case Study Content (Markdown)
                  </label>
                  <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 text-[11px]">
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

                {mdMode === "write" ? (
                  <textarea
                    rows={12}
                    value={projMarkdown}
                    onChange={(e) => {
                      setProjMarkdown(e.target.value);
                      setProjSource("manual");
                    }}
                    placeholder="# Architecture Overview&#10;Write Markdown or click Import README above..."
                    className="input-field py-3 font-mono text-xs leading-relaxed"
                  />
                ) : (
                  <div className="min-h-[260px] rounded-xl border border-border bg-canvas p-5">
                    <MarkdownRenderer content={projMarkdown} />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={savingProject}
                className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingProject ? "Saving..." : "Save Project Page"}</span>
              </button>
            </form>
          </section>

          <form onSubmit={uploadMedia} className="admin-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">
                Project Screenshots &amp; Demo Videos
              </h3>
            </div>
            <input
              type="text"
              value={mediaCaption}
              onChange={(e) => setMediaCaption(e.target.value)}
              placeholder="Caption (optional)"
              className="input-field py-2 text-xs"
            />
            <Dropzone
              file={mediaFile}
              onFileSelect={setMediaFile}
              accept="image/*,video/*"
              label="Drop image or video here or click to browse"
              hint="Displayed on the public /projects/[slug] gallery and portfolio card"
            />
            <button
              type="submit"
              disabled={!mediaFile}
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              Upload Media
            </button>

            {currentProject && currentProject.media.length > 0 && (
              <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                {currentProject.media.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] uppercase text-info">
                        {m.media_type}
                      </span>
                      <p className="truncate text-primary">{m.caption || m.id}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMedia(m.id)}
                      className="text-muted transition hover:text-critical"
                      aria-label="Delete media"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
