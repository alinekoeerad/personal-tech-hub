"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Check,
  ExternalLink,
  FileUp,
  GitBranch,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  UserCircle2,
  X,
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
  sort_order: number;
  has_image?: boolean;
  image_caption?: string;
}

interface MediaItem {
  id: string;
  service_id: string;
  media_type: "image" | "video";
  caption: string;
  sort_order: number;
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
  live_url: string;
  live_url_label: string;
  allow_access_request: boolean;
  access_request_label: string;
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

  // Profile state
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [heroTitle, setHeroTitle] = useState("");
  const [bio, setBio] = useState("");
  const [github, setGithub] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [email, setEmail] = useState("");
  const [telegram, setTelegram] = useState("");
  const [website, setWebsite] = useState("");
  const [hasAvatar, setHasAvatar] = useState(false);
  const [avatarBust, setAvatarBust] = useState(() => Date.now());
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [hasLogo, setHasLogo] = useState(false);
  const [logoBust, setLogoBust] = useState(() => Date.now());
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Entries state
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entryType, setEntryType] = useState<
    "experience" | "education" | "skill" | "achievement"
  >("experience");
  const [entryTitle, setEntryTitle] = useState("");
  const [entrySubtitle, setEntrySubtitle] = useState("");
  const [entryDesc, setEntryDesc] = useState("");
  const [entrySortOrder, setEntrySortOrder] = useState<number>(0);

  // Inline entry editing state
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editType, setEditType] = useState<Entry["entry_type"]>("experience");
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editSortOrder, setEditSortOrder] = useState<number>(0);

  // Entry image upload state
  const [entryImageBust, setEntryImageBust] = useState(() => Date.now());
  const [entryImageFiles, setEntryImageFiles] = useState<Record<string, File | null>>({});
  const [entryImageCaptions, setEntryImageCaptions] = useState<Record<string, string>>({});

  // Project Pages & Media state
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projGithub, setProjGithub] = useState("");
  const [projLiveUrl, setProjLiveUrl] = useState("");
  const [projLiveLabel, setProjLiveLabel] = useState("Live Demo");
  const [projAllowReq, setProjAllowReq] = useState(false);
  const [projReqLabel, setProjReqLabel] = useState("Request Demo Access");
  const [projStack, setProjStack] = useState("");
  const [projShow, setProjShow] = useState(false);
  const [projMarkdown, setProjMarkdown] = useState("");
  const [projSource, setProjSource] = useState("manual");
  const [projSyncedAt, setProjSyncedAt] = useState<string | undefined>(undefined);
  const [mdMode, setMdMode] = useState<"write" | "preview">("write");
  const [importing, setImporting] = useState(false);
  const [savingProject, setSavingProject] = useState(false);

  const [mediaQueue, setMediaQueue] = useState<File[]>([]);
  const [mediaCaption, setMediaCaption] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaEdits, setMediaEdits] = useState<Record<string, { caption: string; sort_order: number }>>({});

  function syncFormFromProject(proj: AdminProject | undefined) {
    if (!proj) return;
    setProjDesc(proj.description || "");
    setProjGithub(proj.github_url || "");
    setProjLiveUrl(proj.live_url || "");
    setProjLiveLabel(proj.live_url_label || "Live Demo");
    setProjAllowReq(Boolean(proj.allow_access_request));
    setProjReqLabel(proj.access_request_label || "Request Demo Access");
    setProjStack((proj.tech_stack || []).join(", "));
    setProjShow(Boolean(proj.show_in_portfolio));
    setProjMarkdown(proj.content_markdown || "");
    setProjSource(proj.content_source || "manual");
    setProjSyncedAt(proj.github_synced_at);
    const nextEdits: Record<string, { caption: string; sort_order: number }> = {};
    for (const m of proj.media || []) {
      nextEdits[m.id] = { caption: m.caption || "", sort_order: m.sort_order ?? 0 };
    }
    setMediaEdits(nextEdits);
  }

  async function loadAll(preserveSelectedId?: string) {
    try {
      const [pubRes, projRes] = await Promise.all([
        apiFetch<{
          profile: {
            full_name: string;
            headline: string;
            hero_title?: string;
            bio_markdown: string;
            has_avatar?: boolean;
            has_logo?: boolean;
            social_links: Record<string, string>;
          };
          entries: Entry[];
        }>("/api/v1/public/portfolio"),
        apiFetch<{ projects: AdminProject[] }>("/api/v1/admin/content/projects"),
      ]);
      setFullName(pubRes.profile.full_name);
      setHeadline(pubRes.profile.headline);
      setHeroTitle(pubRes.profile.hero_title || "");
      setBio(pubRes.profile.bio_markdown);
      setHasAvatar(Boolean(pubRes.profile.has_avatar));
      setHasLogo(Boolean(pubRes.profile.has_logo));
      setGithub(pubRes.profile.social_links?.github || "");
      setLinkedin(pubRes.profile.social_links?.linkedin || "");
      setEmail(pubRes.profile.social_links?.email || "");
      setTelegram(pubRes.profile.social_links?.telegram || "");
      setWebsite(pubRes.profile.social_links?.website || "");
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
    const social_links: Record<string, string> = {};
    if (github.trim()) social_links.github = github.trim();
    if (linkedin.trim()) social_links.linkedin = linkedin.trim();
    if (email.trim()) social_links.email = email.trim();
    if (telegram.trim()) social_links.telegram = telegram.trim();
    if (website.trim()) social_links.website = website.trim();

    try {
      await apiFetch("/api/v1/admin/content/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          headline,
          hero_title: heroTitle,
          bio_markdown: bio,
          social_links,
        }),
      });
      toast.success("Portfolio profile updated.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save profile");
    }
  }

  async function uploadAvatar(e: FormEvent) {
    e.preventDefault();
    if (!avatarFile) return;
    const form = new FormData();
    form.append("file", avatarFile);
    const res = await fetch("/api/v1/admin/content/avatar", {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      toast.error("Avatar upload failed");
      return;
    }
    setAvatarFile(null);
    setHasAvatar(true);
    setAvatarBust(Date.now());
    toast.success("Profile photo uploaded.");
  }

  async function deleteAvatar() {
    try {
      await apiFetch("/api/v1/admin/content/avatar", { method: "DELETE" });
      setHasAvatar(false);
      toast.info("Profile photo removed.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to remove avatar");
    }
  }

  async function uploadLogo(e: FormEvent) {
    e.preventDefault();
    if (!logoFile) return;
    const form = new FormData();
    form.append("file", logoFile);
    const res = await fetch("/api/v1/admin/content/logo", {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      toast.error("Brand logo upload failed");
      return;
    }
    setLogoFile(null);
    setHasLogo(true);
    setLogoBust(Date.now());
    window.dispatchEvent(new Event("pth-logo-updated"));
    toast.success("Brand logo updated.");
  }

  async function deleteLogo() {
    try {
      await apiFetch("/api/v1/admin/content/logo", { method: "DELETE" });
      setHasLogo(false);
      setLogoBust(Date.now());
      window.dispatchEvent(new Event("pth-logo-updated"));
      toast.info("Reverted to default brand logo.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to reset brand logo");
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
          sort_order: Number(entrySortOrder) || 0,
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

  function startEditEntry(en: Entry) {
    setEditingEntryId(en.id);
    setEditType(en.entry_type);
    setEditTitle(en.title);
    setEditSubtitle(en.subtitle);
    setEditDesc(en.description);
    setEditSortOrder(en.sort_order ?? 0);
  }

  async function saveEditEntry(id: string) {
    try {
      await apiFetch(`/api/v1/admin/content/entries/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          entry_type: editType,
          title: editTitle,
          subtitle: editSubtitle,
          description: editDesc,
          sort_order: Number(editSortOrder) || 0,
        }),
      });
      setEditingEntryId(null);
      toast.success("Entry updated.");
      await loadAll(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update entry");
    }
  }

  async function uploadEntryImage(id: string) {
    const file = entryImageFiles[id];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    form.append("caption", entryImageCaptions[id] || "");
    const res = await fetch(`/api/v1/admin/content/entries/${id}/image`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      toast.error("Entry image upload failed");
      return;
    }
    setEntryImageFiles((prev) => ({ ...prev, [id]: null }));
    setEntryImageCaptions((prev) => ({ ...prev, [id]: "" }));
    setEntryImageBust(Date.now());
    toast.success("Entry image uploaded.");
    await loadAll(selectedProjectId);
  }

  async function deleteEntryImage(id: string) {
    await apiFetch(`/api/v1/admin/content/entries/${id}/image`, { method: "DELETE" });
    toast.info("Entry image removed.");
    await loadAll(selectedProjectId);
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
          live_url: projLiveUrl,
          live_url_label: projLiveLabel,
          allow_access_request: projAllowReq,
          access_request_label: projReqLabel,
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
        await loadAll(selectedProjectId);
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
      await loadAll(selectedProjectId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update media item");
    }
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
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Hero Title (&lt;h1&gt;)
              </label>
              <input
                type="text"
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                placeholder="Building resilient backend infrastructure and agentic AI systems."
                className="input-field py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Bio (Markdown supported)
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="input-field py-2 text-xs"
              />
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <p className="text-xs font-semibold text-primary">Contact &amp; Social Links</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">GitHub URL</label>
                  <input
                    type="url"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    placeholder="https://github.com/username"
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">LinkedIn URL</label>
                  <input
                    type="url"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Telegram URL</label>
                  <input
                    type="url"
                    value={telegram}
                    onChange={(e) => setTelegram(e.target.value)}
                    placeholder="https://t.me/username"
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted">Website URL</label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourdomain.com"
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              <Save className="h-3.5 w-3.5" /> Save Profile
            </button>
          </form>

          <form onSubmit={uploadLogo} className="admin-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold text-primary">Brand Logo</h3>
              </div>
              {hasLogo && (
                <button
                  type="button"
                  onClick={deleteLogo}
                  className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-[11px] font-medium text-critical hover:bg-critical/20"
                >
                  <Trash2 className="h-3 w-3" /> Reset to Default
                </button>
              )}
            </div>

            <div className="flex items-center gap-4">
              <img
                src={hasLogo ? `/api/v1/public/logo?t=${logoBust}` : "/logo.png"}
                alt="Active brand logo"
                className="h-14 w-14 rounded-xl border border-white/10 bg-canvas object-contain p-1.5"
              />
              <span className="font-mono text-xs text-muted">
                {hasLogo ? "Custom logo active" : "Default built-in logo"}
              </span>
            </div>

            <Dropzone
              file={logoFile}
              onFileSelect={setLogoFile}
              accept="image/png,image/svg+xml,image/webp,image/jpeg"
              label="Drop a new brand logo here or click to browse"
              hint="Updates header, footer, portal, and admin logos immediately (PNG, SVG, WebP)"
            />
            <button
              type="submit"
              disabled={!logoFile}
              className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
            >
              Upload Brand Logo
            </button>
          </form>

          <form onSubmit={uploadAvatar} className="admin-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCircle2 className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold text-primary">Profile Photo (Avatar)</h3>
              </div>
              {hasAvatar && (
                <button
                  type="button"
                  onClick={deleteAvatar}
                  className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-[11px] font-medium text-critical hover:bg-critical/20"
                >
                  <Trash2 className="h-3 w-3" /> Remove Photo
                </button>
              )}
            </div>

            {hasAvatar && (
              <div className="flex items-center gap-4">
                <img
                  src={`/api/v1/public/avatar?t=${avatarBust}`}
                  alt={fullName || "Profile avatar"}
                  className="h-16 w-16 rounded-2xl border border-white/10 object-cover"
                />
                <span className="font-mono text-xs text-muted">
                  Currently displayed in the homepage hero.
                </span>
              </div>
            )}

            <Dropzone
              file={avatarFile}
              onFileSelect={setAvatarFile}
              accept="image/*"
              label="Drop your profile photo here or click to browse"
              hint="Served publicly from /api/v1/public/avatar"
            />
            <button
              type="submit"
              disabled={!avatarFile}
              className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
            >
              Upload Profile Photo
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
              placeholder="Subtitle / Dates (e.g. Quera · Full Score)"
              className="input-field py-2 text-xs"
            />
            <input
              type="number"
              value={entrySortOrder}
              onChange={(e) => setEntrySortOrder(Number(e.target.value))}
              placeholder="Sort Order (auto by date for Exp/Edu)"
              className="input-field py-2 font-mono text-xs"
            />
            <input
              type="text"
              value={entryDesc}
              onChange={(e) => setEntryDesc(e.target.value)}
              placeholder="Description (supports [label](https://...) links)"
              className="input-field py-2 text-xs sm:col-span-2"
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

          <div className="space-y-3">
            {entries.map((en) => {
              const isEditing = editingEntryId === en.id;
              const selectedFile = entryImageFiles[en.id] ?? null;
              return (
                <div key={en.id} className="admin-card space-y-3 rounded-2xl p-5 text-xs">
                  {isEditing ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as Entry["entry_type"])}
                        className="input-field py-2 text-xs"
                      >
                        <option value="experience">Experience</option>
                        <option value="skill">Skill Group</option>
                        <option value="education">Education</option>
                        <option value="achievement">Achievement</option>
                      </select>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="input-field py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={editSubtitle}
                        onChange={(e) => setEditSubtitle(e.target.value)}
                        placeholder="Subtitle"
                        className="input-field py-2 text-xs"
                      />
                      <input
                        type="number"
                        value={editSortOrder}
                        onChange={(e) => setEditSortOrder(Number(e.target.value))}
                        placeholder="Sort order"
                        className="input-field py-2 font-mono text-xs"
                      />
                      <textarea
                        rows={2}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="input-field py-2 text-xs sm:col-span-2"
                      />
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => saveEditEntry(en.id)}
                          className="btn-press inline-flex items-center gap-1 rounded-xl bg-accent px-3 py-1.5 text-xs font-medium text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingEntryId(null)}
                          className="btn-press inline-flex items-center gap-1 rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs text-muted hover:text-primary"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[10px] text-info">
                            {en.entry_type}
                          </span>
                          <span className="rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[10px] text-muted">
                            #{en.sort_order ?? 0}
                          </span>
                          <span className="font-semibold text-primary">{en.title}</span>
                          {en.subtitle && <span className="text-muted">({en.subtitle})</span>}
                        </div>
                        {en.description && <p className="text-muted">{en.description}</p>}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditEntry(en)}
                          className="text-muted transition hover:text-primary"
                          aria-label={`Edit ${en.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEntry(en.id)}
                          className="text-muted transition hover:text-critical"
                          aria-label={`Delete ${en.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-3">
                    {en.has_image && (
                      <div className="flex items-center gap-2">
                        <img
                          src={`/api/v1/public/entries/${en.id}/image?t=${entryImageBust}`}
                          alt={en.image_caption || en.title}
                          className="h-12 w-16 rounded-lg border border-white/10 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => deleteEntryImage(en.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2 py-1 text-[11px] text-critical hover:bg-critical/20"
                        >
                          <Trash2 className="h-3 w-3" /> Remove Image
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer rounded-lg border border-border bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-muted hover:border-white/20 hover:text-primary">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            setEntryImageFiles((prev) => ({
                              ...prev,
                              [en.id]: e.target.files?.[0] ?? null,
                            }))
                          }
                        />
                        <span>{selectedFile ? selectedFile.name : "Choose Image"}</span>
                      </label>
                      {selectedFile && (
                        <>
                          <input
                            type="text"
                            value={entryImageCaptions[en.id] || ""}
                            onChange={(e) =>
                              setEntryImageCaptions((prev) => ({
                                ...prev,
                                [en.id]: e.target.value,
                              }))
                            }
                            placeholder="Caption (optional)"
                            className="input-field w-44 py-1 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => uploadEntryImage(en.id)}
                            className="btn-press rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-accent/90"
                          >
                            Upload Image
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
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
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-muted">
                    Live Button Label
                  </label>
                  <input
                    type="text"
                    value={projLiveLabel}
                    onChange={(e) => setProjLiveLabel(e.target.value)}
                    placeholder="Live Demo"
                    className="input-field py-2 text-xs"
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
                    className="input-field py-2 text-xs disabled:opacity-50"
                  />
                </div>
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold text-primary">
                  Project Media Gallery (Images &amp; Videos)
                </h3>
              </div>
              {currentProject && (
                <span className="font-mono text-[11px] text-muted">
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
              className="rounded-xl border border-dashed border-white/15 bg-canvas/70 p-4 text-center transition hover:border-white/30"
            >
              <label className="flex cursor-pointer flex-col items-center gap-1.5">
                <FileUp className="h-5 w-5 text-accent" />
                <span className="text-xs font-medium text-primary">
                  Drop multiple images or videos here, or click to select
                </span>
                <span className="text-[11px] text-muted">
                  Displayed in the public /projects/[slug] gallery and portfolio card preview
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-elevated px-2.5 py-1 font-mono text-[11px] text-primary"
                    >
                      <span className="max-w-[180px] truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setMediaQueue((prev) => prev.filter((_, i) => i !== idx))
                        }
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
                    className="input-field py-2 text-xs"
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
                      <div className="overflow-hidden rounded-lg border border-white/10 bg-surface">
                        {m.media_type === "video" ? (
                          <video
                            controls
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
      )}
    </div>
  );
}
