"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, FileUp, Save, Trash2, UserCircle2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { Dropzone } from "@/components/ui/Dropzone";
import { useToast } from "@/components/ui/ToastProvider";

interface ProfileTabProps {
  fullName: string;
  setFullName: (v: string) => void;
  headline: string;
  setHeadline: (v: string) => void;
  heroTitle: string;
  setHeroTitle: (v: string) => void;
  bio: string;
  setBio: (v: string) => void;
  bioDirection: "ltr" | "rtl";
  setBioDirection: (v: "ltr" | "rtl") => void;
  github: string;
  setGithub: (v: string) => void;
  linkedin: string;
  setLinkedin: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  telegram: string;
  setTelegram: (v: string) => void;
  website: string;
  setWebsite: (v: string) => void;
  hasAvatar: boolean;
  setHasAvatar: (v: boolean) => void;
  hasResume: boolean;
  setHasResume: (v: boolean) => void;
}

export function ProfileTab({
  fullName,
  setFullName,
  headline,
  setHeadline,
  heroTitle,
  setHeroTitle,
  bio,
  setBio,
  bioDirection,
  setBioDirection,
  github,
  setGithub,
  linkedin,
  setLinkedin,
  email,
  setEmail,
  telegram,
  setTelegram,
  website,
  setWebsite,
  hasAvatar,
  setHasAvatar,
  hasResume,
  setHasResume,
}: ProfileTabProps) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [avatarBust, setAvatarBust] = useState(() => Date.now());
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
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
          bio_direction: bioDirection,
          social_links,
        }),
      });
      toast.success("Portfolio profile updated.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  async function uploadAvatar(e: FormEvent) {
    e.preventDefault();
    if (!avatarFile || uploadingAvatar) return;
    setUploadingAvatar(true);
    try {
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
    } finally {
      setUploadingAvatar(false);
    }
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

  async function uploadResume(e: FormEvent) {
    e.preventDefault();
    if (!resumeFile || uploadingResume) return;
    setUploadingResume(true);
    try {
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
      setHasResume(true);
      toast.success("Resume PDF uploaded to S3/Silo.");
    } finally {
      setUploadingResume(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveProfile} className="admin-card space-y-5 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h3 className="text-base font-semibold text-primary">Identity &amp; Bio</h3>
            <p className="text-xs text-muted">
              Displayed in the public hero, metadata, and footer.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Profile"}</span>
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="input-field"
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
            className="input-field"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-muted">Bio (Markdown supported)</label>
            <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setBioDirection("ltr")}
                className={`rounded-md px-2.5 py-0.5 ${
                  bioDirection === "ltr" ? "bg-elevated text-primary" : "text-muted"
                }`}
              >
                LTR
              </button>
              <button
                type="button"
                onClick={() => setBioDirection("rtl")}
                className={`rounded-md px-2.5 py-0.5 ${
                  bioDirection === "rtl" ? "bg-elevated text-primary" : "text-muted"
                }`}
              >
                RTL
              </button>
            </div>
          </div>
          <textarea
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            dir={bioDirection}
            className={`input-field ${bioDirection === "rtl" ? "font-fa" : ""}`}
          />
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-semibold text-primary">Contact &amp; Social Links</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">GitHub URL</label>
              <input
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/username"
                className="input-field font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">LinkedIn URL</label>
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="input-field font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Telegram URL</label>
              <input
                type="url"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="https://t.me/username"
                className="input-field font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-muted">Website URL</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourdomain.com"
                className="input-field font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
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
                className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-xs font-medium text-critical hover:bg-critical/20"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            )}
          </div>

          {hasAvatar && (
            <div className="flex items-center gap-4">
              <img
                src={`/api/v1/public/avatar?t=${avatarBust}`}
                alt={fullName || "Profile avatar"}
                className="h-16 w-16 rounded-2xl border border-border object-cover"
              />
              <span className="font-mono text-xs text-muted">
                Displayed in the homepage hero.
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
            disabled={!avatarFile || uploadingAvatar}
            className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
          >
            {uploadingAvatar ? "Uploading..." : "Upload Profile Photo"}
          </button>
        </form>

        <form onSubmit={uploadResume} className="admin-card space-y-4 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">Resume PDF</h3>
            </div>
            <Link
              href="/admin/resume"
              className="inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/25"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Open Resume Builder</span>
            </Link>
          </div>

          <p className="text-xs text-muted">
            {hasResume
              ? "A Resume PDF is currently published at /api/v1/public/resume."
              : "No Resume PDF published yet. Use the Resume Builder or upload a PDF directly."}
          </p>

          <Dropzone
            file={resumeFile}
            onFileSelect={setResumeFile}
            accept="application/pdf"
            label="Drop an existing Resume PDF here or click to browse"
            hint="Replaces the active /api/v1/public/resume file"
          />
          <button
            type="submit"
            disabled={!resumeFile || uploadingResume}
            className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
          >
            {uploadingResume ? "Uploading..." : "Upload Resume PDF"}
          </button>
        </form>
      </div>
    </div>
  );
}
