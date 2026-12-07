"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileUp, Image as ImageIcon, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface Entry {
  id: string;
  entry_type: "experience" | "education" | "skill" | "achievement";
  title: string;
  subtitle: string;
  description: string;
}

interface ServiceOption {
  id: string;
  name: string;
  access_mode: string;
}

export default function AdminContentCMSPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"profile" | "entries" | "media">("profile");
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [github, setGithub] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [entries, setEntries] = useState<Entry[]>([]);
  const [entryType, setEntryType] = useState<"experience" | "education" | "skill" | "achievement">("experience");
  const [entryTitle, setEntryTitle] = useState("");
  const [entrySubtitle, setEntrySubtitle] = useState("");
  const [entryDesc, setEntryDesc] = useState("");

  const [services, setServices] = useState<ServiceOption[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaCaption, setMediaCaption] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      await apiFetch("/api/v1/auth/me");
      const [pubRes, svcRes] = await Promise.all([
        apiFetch<{
          profile: {
            full_name: string;
            headline: string;
            bio_markdown: string;
            social_links: Record<string, string>;
          };
          entries: Entry[];
        }>("/api/v1/public/portfolio"),
        apiFetch<{ services: ServiceOption[] }>("/api/v1/admin/services"),
      ]);
      setFullName(pubRes.profile.full_name);
      setHeadline(pubRes.profile.headline);
      setBio(pubRes.profile.bio_markdown);
      setGithub(pubRes.profile.social_links?.github || "");
      setEntries(pubRes.entries || []);
      setServices(svcRes.services || []);
      if (svcRes.services?.length && !selectedServiceId) {
        setSelectedServiceId(svcRes.services[0].id);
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

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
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
      setMessage("Portfolio profile updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save profile");
    }
  }

  async function uploadResume(e: FormEvent) {
    e.preventDefault();
    if (!resumeFile) return;
    setError(null);
    setMessage(null);
    const form = new FormData();
    form.append("file", resumeFile);
    const res = await fetch("/api/v1/admin/content/resume", {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      setError("Resume upload failed");
      return;
    }
    setResumeFile(null);
    setMessage("Resume PDF uploaded to S3/Silo.");
  }

  async function addEntry(e: FormEvent) {
    e.preventDefault();
    setError(null);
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
    await loadAll();
  }

  async function deleteEntry(id: string) {
    await apiFetch(`/api/v1/admin/content/entries/${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function uploadMedia(e: FormEvent) {
    e.preventDefault();
    if (!mediaFile || !selectedServiceId) return;
    setError(null);
    setMessage(null);
    const form = new FormData();
    form.append("file", mediaFile);
    form.append("caption", mediaCaption);
    const res = await fetch(`/api/v1/admin/content/projects/${selectedServiceId}/media`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      setError("Media upload failed");
      return;
    }
    setMediaFile(null);
    setMediaCaption("");
    setMessage("Project screenshot/video uploaded.");
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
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
            <h1 className="text-lg font-semibold text-primary">Content &amp; Portfolio CMS</h1>
            <p className="text-xs text-muted">
              Update your public English Stealth Portfolio without touching code.
            </p>
          </div>
        </div>
      </header>

      {message && (
        <div className="mb-5 rounded-lg border border-healthy/40 bg-healthy/10 px-4 py-2.5 text-xs text-healthy">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-5 rounded-lg border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
          {error}
        </div>
      )}

      <div className="mb-6 flex gap-2 border-b border-border pb-3">
        {(
          [
            ["profile", "Profile & Resume"],
            ["entries", "Experience & Skills"],
            ["media", "Project Media"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              tab === key ? "bg-elevated text-primary" : "text-muted hover:bg-surface hover:text-primary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <div className="space-y-6">
          <form onSubmit={saveProfile} className="space-y-4 rounded-xl border border-border bg-surface p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-muted">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-muted">Headline</label>
                <input
                  type="text"
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted">Bio</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted">GitHub URL</label>
              <input
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Profile</span>
            </button>
          </form>

          <form onSubmit={uploadResume} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-6">
            <div className="flex items-center gap-3">
              <FileUp className="h-5 w-5 text-accent" />
              <div>
                <p className="text-sm font-medium text-primary">Upload Resume PDF</p>
                <p className="text-xs text-muted">Stored in S3/Silo and served at /api/v1/public/resume</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                className="text-xs text-muted"
              />
              <button
                type="submit"
                disabled={!resumeFile}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                Upload PDF
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === "entries" && (
        <div className="space-y-6">
          <form onSubmit={addEntry} className="grid gap-3 rounded-xl border border-border bg-surface p-5 sm:grid-cols-4">
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as Entry["entry_type"])}
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary"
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
              placeholder="Title (e.g. Backend Engineer)"
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary"
            />
            <input
              type="text"
              value={entrySubtitle}
              onChange={(e) => setEntrySubtitle(e.target.value)}
              placeholder="Company / Period"
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Entry</span>
            </button>
            <input
              type="text"
              value={entryDesc}
              onChange={(e) => setEntryDesc(e.target.value)}
              placeholder="Description or comma-separated skills..."
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary sm:col-span-4"
            />
          </form>

          <div className="space-y-2">
            {entries.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-xs"
              >
                <div>
                  <span className="mr-2 rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-info">
                    {e.entry_type}
                  </span>
                  <span className="font-medium text-primary">{e.title}</span>
                  {e.subtitle && <span className="ml-2 text-muted">· {e.subtitle}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => deleteEntry(e.id)}
                  className="text-critical hover:opacity-80"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "media" && (
        <form onSubmit={uploadMedia} className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-medium text-primary">Upload Project Screenshot or Demo Video</h2>
          </div>
          <p className="text-xs text-muted">
            Only services set to Access Mode = Public appear on the Stealth Showcase homepage.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.access_mode})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={mediaCaption}
              onChange={(e) => setMediaCaption(e.target.value)}
              placeholder="Caption (optional)"
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary"
            />
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
              className="text-xs text-muted"
            />
          </div>
          <button
            type="submit"
            disabled={!mediaFile || !selectedServiceId}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            Upload Media
          </button>
        </form>
      )}
    </main>
  );
}
