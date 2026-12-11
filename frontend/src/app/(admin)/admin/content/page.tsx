"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { FileUp, Image as ImageIcon, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { Dropzone } from "@/components/ui/Dropzone";
import { useToast } from "@/components/ui/ToastProvider";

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

const cmsTabs = [
  { key: "profile", label: "Profile & Resume" },
  { key: "entries", label: "Experience & Skills" },
  { key: "media", label: "Project Media" },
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

  const [services, setServices] = useState<ServiceOption[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaCaption, setMediaCaption] = useState("");

  async function loadAll() {
    try {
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
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add entry");
    }
  }

  async function deleteEntry(id: string) {
    await apiFetch(`/api/v1/admin/content/entries/${id}`, { method: "DELETE" });
    toast.info("Entry removed.");
    await loadAll();
  }

  async function uploadMedia(e: FormEvent) {
    e.preventDefault();
    if (!mediaFile || !selectedServiceId) return;
    const form = new FormData();
    form.append("file", mediaFile);
    form.append("caption", mediaCaption);
    const res = await fetch(`/api/v1/admin/content/projects/${selectedServiceId}/media`, {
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
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-primary">
          Content &amp; Portfolio CMS
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Manage your public English Stealth Portfolio profile, resume PDF, and case study media.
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
        <form onSubmit={uploadMedia} className="admin-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-primary">
              Upload Project Screenshot or Demo Video
            </h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="input-field py-2 text-xs"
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
              className="input-field py-2 text-xs"
            />
          </div>
          <Dropzone
            file={mediaFile}
            onFileSelect={setMediaFile}
            accept="image/*,video/*"
            label="Drop image or video here or click to browse"
            hint="Displayed on public showcase project cards"
          />
          <button
            type="submit"
            disabled={!mediaFile}
            className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            Upload Media
          </button>
        </form>
      )}
    </div>
  );
}
