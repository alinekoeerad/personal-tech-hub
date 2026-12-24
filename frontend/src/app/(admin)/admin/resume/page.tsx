"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Import,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCircle2,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import {
  DEFAULT_RESUME_DATA,
  generateResumePdfBlob,
  mergeResumeData,
  prepareSquarePhotoDataUrl,
  ResumeData,
  ResumeTemplate,
  sortSkillsByHeadline,
  stripMarkdown,
} from "@/lib/resume-pdf";
import { useToast } from "@/components/ui/ToastProvider";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function moveItem<T>(arr: T[], index: number, dir: -1 | 1): T[] {
  const next = index + dir;
  if (next < 0 || next >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}

function splitSubtitleAndDate(subtitle: string): { org: string; date: string } {
  const parts = (subtitle || "")
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (/\d{4}|present/i.test(last)) {
      return { org: parts.slice(0, -1).join(" · "), date: last };
    }
  }
  return { org: subtitle.trim(), date: "" };
}

export default function AdminResumeBuilderPage() {
  const toast = useToast();
  const [data, setData] = useState<ResumeData>(DEFAULT_RESUME_DATA);
  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [hasPublishedResume, setHasPublishedResume] = useState(false);
  const [hasPortfolioAvatar, setHasPortfolioAvatar] = useState(false);
  const [openSection, setOpenSection] = useState<string>("header");
  const loadedOnceRef = useRef(false);

  const loadDraft = useCallback(async () => {
    if (loadedOnceRef.current) return;
    loadedOnceRef.current = true;
    setLoading(true);
    try {
      const [draftRes, pubRes] = await Promise.all([
        apiFetch<{ resume_data: Partial<ResumeData> }>("/api/v1/admin/content/resume-draft"),
        apiFetch<{ profile: { has_resume?: boolean; has_avatar?: boolean } }>(
          "/api/v1/public/portfolio"
        ).catch(() => null),
      ]);
      if (draftRes?.resume_data && Object.keys(draftRes.resume_data).length > 0) {
        setData(mergeResumeData(draftRes.resume_data));
      }
      if (pubRes?.profile) {
        setHasPublishedResume(Boolean(pubRes.profile.has_resume));
        setHasPortfolioAvatar(Boolean(pubRes.profile.has_avatar));
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load resume draft");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDraft();
  }, [loadDraft]);

  async function handlePhotoFile(file: File | null) {
    if (!file) return;
    try {
      const dataUrl = await prepareSquarePhotoDataUrl(file);
      setData((prev) => ({
        ...prev,
        header: { ...prev.header, photoDataUrl: dataUrl, showPhoto: true },
      }));
      toast.success("Resume photo updated.");
    } catch {
      toast.error("Failed to process image file.");
    }
  }

  async function usePortfolioAvatar() {
    try {
      const dataUrl = await prepareSquarePhotoDataUrl("/api/v1/public/avatar");
      setData((prev) => ({
        ...prev,
        header: { ...prev.header, photoDataUrl: dataUrl, showPhoto: true },
      }));
      toast.success("Imported profile photo from portfolio.");
    } catch {
      toast.error("No portfolio avatar found or failed to load.");
    }
  }

  async function importFromPortfolio() {
    try {
      const pub = await apiFetch<{
        profile: {
          full_name: string;
          headline: string;
          bio_markdown: string;
          has_avatar?: boolean;
          social_links: Record<string, string>;
        };
        entries: {
          id: string;
          entry_type: "experience" | "education" | "skill" | "achievement";
          title: string;
          subtitle: string;
          description: string;
        }[];
        projects: {
          id: string;
          name: string;
          description: string;
          tech_stack: string[];
          github_url: string;
          live_url?: string;
        }[];
      }>("/api/v1/public/portfolio");

      let importedPhoto = data.header.photoDataUrl || "";
      if (pub.profile?.has_avatar) {
        setHasPortfolioAvatar(true);
        try {
          importedPhoto = await prepareSquarePhotoDataUrl("/api/v1/public/avatar");
        } catch {
          // ignore if avatar fetch fails
        }
      }

      const exp = (pub.entries || [])
        .filter((e) => e.entry_type === "experience")
        .map((e) => {
          const { org, date } = splitSubtitleAndDate(e.subtitle);
          const dateParts = date
            .split(/\s*[–—-]\s*/)
            .map((s) => s.trim())
            .filter(Boolean);
          return {
            id: e.id || uid(),
            role: e.title,
            company: org,
            location: "",
            startDate: dateParts[0] || date,
            endDate: dateParts[1] || "",
            bullets: e.description ? [stripMarkdown(e.description)] : [],
          };
        });

      const edu = (pub.entries || [])
        .filter((e) => e.entry_type === "education")
        .map((e) => {
          const { org, date } = splitSubtitleAndDate(e.subtitle);
          return {
            id: e.id || uid(),
            degree: e.title,
            institution: org,
            date,
            details: stripMarkdown(e.description || ""),
          };
        });

      const rawSkills = (pub.entries || [])
        .filter((e) => e.entry_type === "skill")
        .map((e) => ({
          id: e.id || uid(),
          category: e.title,
          items: stripMarkdown(e.description || e.subtitle || ""),
        }));
      const targetTitle = pub.profile?.headline || data.header.title;
      const skills = sortSkillsByHeadline(rawSkills, targetTitle);

      const achievements = (pub.entries || [])
        .filter((e) => e.entry_type === "achievement")
        .map((e) => ({
          id: e.id || uid(),
          title: e.title,
          issuer: e.subtitle,
          date: "",
        }));

      const projects = (pub.projects || []).slice(0, 6).map((p) => ({
        id: p.id || uid(),
        name: p.name,
        techStack: (p.tech_stack || []).join(", "),
        link: p.live_url || p.github_url || "",
        description: stripMarkdown(p.description || ""),
      }));

      setData((prev) => ({
        ...prev,
        header: {
          ...prev.header,
          fullName: pub.profile?.full_name || prev.header.fullName,
          title: pub.profile?.headline || prev.header.title,
          email: pub.profile?.social_links?.email || prev.header.email,
          github: pub.profile?.social_links?.github || prev.header.github,
          linkedin: pub.profile?.social_links?.linkedin || prev.header.linkedin,
          website: pub.profile?.social_links?.website || prev.header.website,
          photoDataUrl: importedPhoto || prev.header.photoDataUrl,
          showPhoto: importedPhoto ? true : prev.header.showPhoto,
        },
        summary: stripMarkdown(pub.profile?.bio_markdown || "") || prev.summary,
        experience: exp.length > 0 ? exp : prev.experience,
        education: edu.length > 0 ? edu : prev.education,
        skills: skills.length > 0 ? skills : prev.skills,
        projects: projects.length > 0 ? projects : prev.projects,
        achievements: achievements.length > 0 ? achievements : prev.achievements,
      }));
      toast.success("Imported profile, photo, entries, and projects from your portfolio.");
    } catch {
      toast.error("Failed to import portfolio data");
    }
  }

  async function saveDraft() {
    setSavingDraft(true);
    try {
      await apiFetch("/api/v1/admin/content/resume-draft", {
        method: "PUT",
        body: JSON.stringify({ resume_data: data }),
      });
      toast.success("Resume draft saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save draft");
    } finally {
      setSavingDraft(false);
    }
  }

  async function downloadPdf() {
    try {
      const blob = await generateResumePdfBlob(data);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = (data.header.fullName || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.href = url;
      a.download = `${slug}-resume.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to generate PDF.");
    }
  }

  async function publishToWebsite() {
    setPublishing(true);
    try {
      await apiFetch("/api/v1/admin/content/resume-draft", {
        method: "PUT",
        body: JSON.stringify({ resume_data: data }),
      });

      const blob = await generateResumePdfBlob(data);
      const file = new File([blob], "resume.pdf", { type: "application/pdf" });
      const form = new FormData();
      form.append("file", file);

      const res = await fetch("/api/v1/admin/content/resume", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      setHasPublishedResume(true);
      toast.success("Resume PDF published to your website!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish Resume PDF");
    } finally {
      setPublishing(false);
    }
  }

  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? "" : key));
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted">Loading Resume Builder...</div>;
  }

  const isExecutive = data.template === "executive";
  const isModern = data.template === "modern";
  const accent = data.template === "classic" ? "#0F172A" : data.accentColor;
  const showPhoto = Boolean(data.header.showPhoto !== false && data.header.photoDataUrl);
  const contactItems = [
    { label: "Location", value: data.header.location },
    { label: "Email", value: data.header.email },
    { label: "Phone", value: data.header.phone },
    { label: "GitHub", value: data.header.github?.replace(/^https?:\/\/(www\.)?/i, "") },
    { label: "LinkedIn", value: data.header.linkedin?.replace(/^https?:\/\/(www\.)?/i, "") },
    { label: "Website", value: data.header.website?.replace(/^https?:\/\/(www\.)?/i, "") },
  ].filter((c) => Boolean(c.value?.trim()));

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="admin-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-primary">Resume Builder</h2>
            <p className="text-xs text-muted">
              Build an executive A4 PDF with portrait photo and publish directly to your website.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={importFromPortfolio}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 text-xs font-medium text-primary hover:border-accent/40"
          >
            <Import className="h-3.5 w-3.5 text-accent" />
            <span>Import from Portfolio</span>
          </button>

          <button
            type="button"
            disabled={savingDraft}
            onClick={saveDraft}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 text-xs font-medium text-primary hover:border-accent/40 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingDraft ? "Saving..." : "Save Draft"}</span>
          </button>

          <button
            type="button"
            onClick={downloadPdf}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 text-xs font-medium text-primary hover:border-accent/40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={publishToWebsite}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent/90 disabled:opacity-50"
          >
            <UploadCloud className="h-4 w-4" />
            <span>{publishing ? "Publishing..." : "Publish to Website"}</span>
          </button>

          {hasPublishedResume && (
            <a
              href="/api/v1/public/resume"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press inline-flex items-center gap-1 rounded-xl border border-healthy/30 bg-healthy/10 px-3 py-2 font-mono text-xs text-healthy hover:bg-healthy/20"
            >
              <span>Live PDF</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {/* Split Screen Workspace */}
      <div className="grid gap-6 xl:grid-cols-[1fr_520px] xl:items-start">
        {/* Left Form Sections */}
        <div className="space-y-3">
          {/* Template & Style */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("style")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">Template &amp; Style</span>
              {openSection === "style" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "style" && (
              <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">Layout</label>
                  <select
                    value={data.template}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        template: e.target.value as ResumeTemplate,
                      }))
                    }
                    className="input-field"
                  >
                    <option value="executive">Executive Two-Column (Recommended)</option>
                    <option value="modern">Modern Banner Header</option>
                    <option value="classic">Classic ATS (Single-Column)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(data.accentColor) ? data.accentColor : "#2563EB"
                      }
                      onChange={(e) =>
                        setData((prev) => ({ ...prev, accentColor: e.target.value.toUpperCase() }))
                      }
                      disabled={data.template === "classic"}
                      className="h-9 w-11 cursor-pointer rounded-lg border border-border bg-transparent p-0 disabled:opacity-40"
                    />
                    <input
                      type="text"
                      value={data.accentColor}
                      onChange={(e) =>
                        setData((prev) => ({ ...prev, accentColor: e.target.value }))
                      }
                      disabled={data.template === "classic"}
                      className="input-field font-mono text-xs uppercase disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Header, Portrait Photo & Contact */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("header")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">
                Header, Portrait Photo &amp; Contact
              </span>
              {openSection === "header" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "header" && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                {/* Portrait Photo Control */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-canvas/60 p-3.5">
                  <div className="flex items-center gap-3.5">
                    {data.header.photoDataUrl ? (
                      <img
                        src={data.header.photoDataUrl}
                        alt="Resume portrait"
                        className="h-14 w-14 rounded-full border border-border object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-border bg-surface text-muted">
                        <UserCircle2 className="h-7 w-7" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-primary">Portrait Photo</p>
                      <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-muted">
                        <input
                          type="checkbox"
                          checked={data.header.showPhoto !== false}
                          onChange={(e) =>
                            setData((p) => ({
                              ...p,
                              header: { ...p.header, showPhoto: e.target.checked },
                            }))
                          }
                        />
                        <span>Include photo in PDF</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/25">
                      <Camera className="h-3.5 w-3.5" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handlePhotoFile(e.target.files?.[0] ?? null);
                          e.target.value = "";
                        }}
                      />
                    </label>

                    {hasPortfolioAvatar && (
                      <button
                        type="button"
                        onClick={usePortfolioAvatar}
                        className="btn-press rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-primary hover:border-accent/40"
                      >
                        Use Portfolio Photo
                      </button>
                    )}

                    {data.header.photoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setData((p) => ({
                            ...p,
                            header: { ...p.header, photoDataUrl: "", showPhoto: false },
                          }))
                        }
                        className="rounded-xl border border-critical/30 bg-critical/10 p-1.5 text-critical hover:bg-critical/20"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={data.header.fullName}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, fullName: e.target.value } }))
                    }
                    placeholder="Full Name"
                    className="input-field"
                  />
                  <input
                    type="text"
                    value={data.header.title}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, title: e.target.value } }))
                    }
                    placeholder="Target Title (e.g. Senior Backend Engineer)"
                    className="input-field"
                  />
                  <input
                    type="email"
                    value={data.header.email}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, email: e.target.value } }))
                    }
                    placeholder="Email"
                    className="input-field"
                  />
                  <input
                    type="text"
                    value={data.header.phone}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, phone: e.target.value } }))
                    }
                    placeholder="Phone (optional)"
                    className="input-field"
                  />
                  <input
                    type="text"
                    value={data.header.location}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, location: e.target.value } }))
                    }
                    placeholder="Location (e.g. Tehran / Remote)"
                    className="input-field"
                  />
                  <input
                    type="text"
                    value={data.header.website}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, website: e.target.value } }))
                    }
                    placeholder="Website URL"
                    className="input-field font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={data.header.github}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, github: e.target.value } }))
                    }
                    placeholder="GitHub URL"
                    className="input-field font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={data.header.linkedin}
                    onChange={(e) =>
                      setData((p) => ({ ...p, header: { ...p.header, linkedin: e.target.value } }))
                    }
                    placeholder="LinkedIn URL"
                    className="input-field font-mono text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("summary")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">Professional Summary</span>
              {openSection === "summary" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "summary" && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                <textarea
                  rows={4}
                  value={data.summary}
                  onChange={(e) => setData((p) => ({ ...p, summary: e.target.value }))}
                  placeholder="Concise 3-4 line summary of your engineering background..."
                  className="input-field"
                />
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-muted">
                    {data.summary.trim().length} chars (~{Math.max(1, Math.ceil(data.summary.trim().length / 95))} lines)
                  </span>
                  <span
                    className={
                      data.summary.trim().length === 0
                        ? "text-muted"
                        : data.summary.trim().length <= 420
                          ? "text-healthy"
                          : "text-warning"
                    }
                  >
                    {data.summary.trim().length === 0
                      ? "Ideal: 250–420 chars (3–4 lines)"
                      : data.summary.trim().length <= 420
                        ? "Concise & scannable (ideal)"
                        : "Consider tightening to 3–4 lines for HR scan"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Experience */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("experience")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">
                Experience ({data.experience.length})
              </span>
              {openSection === "experience" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "experience" && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                {data.experience.map((exp, idx) => (
                  <div
                    key={exp.id}
                    className="space-y-3 rounded-xl border border-border bg-canvas/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-muted">Role #{idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setData((p) => ({
                              ...p,
                              experience: moveItem(p.experience, idx, -1),
                            }))
                          }
                          className="rounded p-1 text-muted hover:text-primary disabled:opacity-30"
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.experience.length - 1}
                          onClick={() =>
                            setData((p) => ({
                              ...p,
                              experience: moveItem(p.experience, idx, 1),
                            }))
                          }
                          className="rounded p-1 text-muted hover:text-primary disabled:opacity-30"
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setData((p) => ({
                              ...p,
                              experience: p.experience.filter((item) => item.id !== exp.id),
                            }))
                          }
                          className="rounded p-1 text-muted hover:text-critical"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, role: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Role / Title"
                        className="input-field"
                      />
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, company: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Company"
                        className="input-field"
                      />
                      <input
                        type="text"
                        value={exp.startDate}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, startDate: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Start (e.g. Jan 2023)"
                        className="input-field"
                      />
                      <input
                        type="text"
                        value={exp.endDate}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, endDate: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="End (e.g. Present)"
                        className="input-field"
                      />
                      <input
                        type="text"
                        value={exp.location}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, location: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Location (optional, e.g. Remote)"
                        className="input-field sm:col-span-2"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={(exp.bullets || []).join("\n")}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          experience: p.experience.map((it) =>
                            it.id === exp.id
                              ? { ...it, bullets: e.target.value.split("\n") }
                              : it
                          ),
                        }))
                      }
                      placeholder="One bullet point per line..."
                      className="input-field text-xs"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setData((p) => ({
                      ...p,
                      experience: [
                        ...p.experience,
                        {
                          id: uid(),
                          role: "",
                          company: "",
                          location: "",
                          startDate: "",
                          endDate: "",
                          bullets: [""],
                        },
                      ],
                    }))
                  }
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Role
                </button>
              </div>
            )}
          </div>

          {/* Skills */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("skills")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">
                Technical Skills ({data.skills.length})
              </span>
              {openSection === "skills" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "skills" && (
              <div className="mt-4 space-y-3 border-t border-border pt-4">
                {data.skills.map((sk, idx) => (
                  <div key={sk.id} className="flex items-start gap-2">
                    <div className="flex flex-col pt-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setData((p) => ({ ...p, skills: moveItem(p.skills, idx, -1) }))
                        }
                        className="text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move skill up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.skills.length - 1}
                        onClick={() =>
                          setData((p) => ({ ...p, skills: moveItem(p.skills, idx, 1) }))
                        }
                        className="text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move skill down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={sk.category}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          skills: p.skills.map((it) =>
                            it.id === sk.id ? { ...it, category: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Category (e.g. Backend)"
                      className="input-field w-40"
                    />
                    <input
                      type="text"
                      value={sk.items}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          skills: p.skills.map((it) =>
                            it.id === sk.id ? { ...it, items: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Go, Python, PostgreSQL, Docker"
                      className="input-field flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          skills: p.skills.filter((it) => it.id !== sk.id),
                        }))
                      }
                      className="p-2 text-muted hover:text-critical"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setData((p) => ({
                        ...p,
                        skills: [...p.skills, { id: uid(), category: "", items: "" }],
                      }))
                    }
                    className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Skill Group
                  </button>
                  {data.skills.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setData((p) => ({
                          ...p,
                          skills: sortSkillsByHeadline(p.skills, p.header.title),
                        }));
                        toast.success("Skills ordered by relevance to your target title.");
                      }}
                      className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 text-xs font-medium text-primary hover:border-accent/40"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-accent" /> Auto-Order by Target Title
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Projects */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("projects")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">
                Selected Projects ({data.projects.length})
              </span>
              {openSection === "projects" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "projects" && (
              <div className="mt-4 space-y-3 border-t border-border pt-4">
                {data.projects.map((proj, idx) => (
                  <div
                    key={proj.id}
                    className="space-y-2.5 rounded-xl border border-border bg-canvas/60 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={proj.name}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            projects: p.projects.map((it) =>
                              it.id === proj.id ? { ...it, name: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Project Name"
                        className="input-field flex-1"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setData((p) => ({ ...p, projects: moveItem(p.projects, idx, -1) }))
                        }
                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move project up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.projects.length - 1}
                        onClick={() =>
                          setData((p) => ({ ...p, projects: moveItem(p.projects, idx, 1) }))
                        }
                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move project down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setData((p) => ({
                            ...p,
                            projects: p.projects.filter((it) => it.id !== proj.id),
                          }))
                        }
                        className="p-1.5 text-muted hover:text-critical"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={proj.techStack}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            projects: p.projects.map((it) =>
                              it.id === proj.id ? { ...it, techStack: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Tech Stack (e.g. Go, Next.js)"
                        className="input-field font-mono text-xs"
                      />
                      <input
                        type="text"
                        value={proj.link}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            projects: p.projects.map((it) =>
                              it.id === proj.id ? { ...it, link: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="URL"
                        className="input-field font-mono text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          projects: p.projects.map((it) =>
                            it.id === proj.id ? { ...it, description: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Short impact description"
                      className="input-field text-xs"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setData((p) => ({
                      ...p,
                      projects: [
                        ...p.projects,
                        { id: uid(), name: "", techStack: "", link: "", description: "" },
                      ],
                    }))
                  }
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Project
                </button>
              </div>
            )}
          </div>

          {/* Education */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("education")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">
                Education ({data.education.length})
              </span>
              {openSection === "education" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "education" && (
              <div className="mt-4 space-y-3 border-t border-border pt-4">
                {data.education.map((ed, idx) => (
                  <div
                    key={ed.id}
                    className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={ed.degree}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === ed.id ? { ...it, degree: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Degree (e.g. B.Sc. Computer Engineering)"
                        className="input-field flex-1"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setData((p) => ({ ...p, education: moveItem(p.education, idx, -1) }))
                        }
                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move education up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.education.length - 1}
                        onClick={() =>
                          setData((p) => ({ ...p, education: moveItem(p.education, idx, 1) }))
                        }
                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move education down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setData((p) => ({
                            ...p,
                            education: p.education.filter((it) => it.id !== ed.id),
                          }))
                        }
                        className="p-1.5 text-muted hover:text-critical"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={ed.institution}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === ed.id ? { ...it, institution: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="University / Institution"
                        className="input-field"
                      />
                      <input
                        type="text"
                        value={ed.date}
                        onChange={(e) =>
                          setData((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === ed.id ? { ...it, date: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Dates (e.g. 2019–2023)"
                        className="input-field"
                      />
                    </div>
                    <input
                      type="text"
                      value={ed.details}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          education: p.education.map((it) =>
                            it.id === ed.id ? { ...it, details: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Honors / GPA / Thesis (optional)"
                      className="input-field text-xs"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setData((p) => ({
                      ...p,
                      education: [
                        ...p.education,
                        { id: uid(), degree: "", institution: "", date: "", details: "" },
                      ],
                    }))
                  }
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Education
                </button>
              </div>
            )}
          </div>

          {/* Achievements */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("achievements")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">
                Achievements &amp; Certifications ({data.achievements.length})
              </span>
              {openSection === "achievements" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "achievements" && (
              <div className="mt-4 space-y-3 border-t border-border pt-4">
                {data.achievements.map((ach, idx) => (
                  <div key={ach.id} className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          achievements: moveItem(p.achievements, idx, -1),
                        }))
                      }
                      className="p-1 text-muted hover:text-primary disabled:opacity-30"
                      aria-label="Move achievement up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === data.achievements.length - 1}
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          achievements: moveItem(p.achievements, idx, 1),
                        }))
                      }
                      className="p-1 text-muted hover:text-primary disabled:opacity-30"
                      aria-label="Move achievement down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="text"
                      value={ach.title}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          achievements: p.achievements.map((it) =>
                            it.id === ach.id ? { ...it, title: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Title"
                      className="input-field min-w-[160px] flex-1"
                    />
                    <input
                      type="text"
                      value={ach.issuer}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          achievements: p.achievements.map((it) =>
                            it.id === ach.id ? { ...it, issuer: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Issuer"
                      className="input-field w-36"
                    />
                    <input
                      type="text"
                      value={ach.date}
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          achievements: p.achievements.map((it) =>
                            it.id === ach.id ? { ...it, date: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Year"
                      className="input-field w-24"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          achievements: p.achievements.filter((it) => it.id !== ach.id),
                        }))
                      }
                      className="p-2 text-muted hover:text-critical"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setData((p) => ({
                      ...p,
                      achievements: [
                        ...p.achievements,
                        { id: uid(), title: "", issuer: "", date: "" },
                      ],
                    }))
                  }
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Achievement
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Live A4 Preview */}
        <div className="xl:sticky xl:top-20">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Live A4 Preview
            </span>
            <span className="font-mono text-[11px] text-muted">
              {isExecutive
                ? "Executive Two-Column"
                : isModern
                  ? "Modern Banner"
                  : "Classic ATS"}
            </span>
          </div>

          {isExecutive ? (
            <div className="grid min-h-[720px] grid-cols-[168px_1fr] overflow-hidden rounded-2xl border border-border bg-white text-slate-900 shadow-2xl">
              {/* Left Sidebar */}
              <div className="space-y-4 border-r border-slate-200 bg-[#F4F5F8] p-4">
                {showPhoto && (
                  <div className="flex justify-center pt-1">
                    <img
                      src={data.header.photoDataUrl}
                      alt={data.header.fullName || "Portrait"}
                      className="h-20 w-20 rounded-full object-cover ring-2 ring-offset-2"
                      style={{ ["--tw-ring-color" as string]: accent }}
                    />
                  </div>
                )}

                {contactItems.length > 0 && (
                  <div className="space-y-1.5">
                    <h3
                      className="border-b border-slate-300 pb-0.5 text-[8.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Contact
                    </h3>
                    <div className="space-y-1.5 text-[8.5px]">
                      {contactItems.map((c) => (
                        <div key={c.label}>
                          <p className="text-[7px] font-bold uppercase text-slate-500">{c.label}</p>
                          <p className="break-all text-slate-800">{c.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {data.skills.length > 0 && (
                  <div className="space-y-1.5">
                    <h3
                      className="border-b border-slate-300 pb-0.5 text-[8.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Skills
                    </h3>
                    <div className="space-y-1.5 text-[8.5px]">
                      {data.skills.map((s) => (
                        <div key={s.id}>
                          {s.category && <p className="font-bold text-slate-900">{s.category}</p>}
                          <p className="text-slate-600">{s.items}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {data.education.length > 0 && (
                  <div className="space-y-1.5">
                    <h3
                      className="border-b border-slate-300 pb-0.5 text-[8.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Education
                    </h3>
                    <div className="space-y-1.5 text-[8.5px]">
                      {data.education.map((ed) => (
                        <div key={ed.id}>
                          <p className="font-bold text-slate-900">{ed.degree}</p>
                          <p className="text-slate-700">{ed.institution}</p>
                          {ed.date && <p className="italic text-slate-500">{ed.date}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {data.achievements.length > 0 && (
                  <div className="space-y-1.5">
                    <h3
                      className="border-b border-slate-300 pb-0.5 text-[8.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Certifications
                    </h3>
                    <div className="space-y-1 text-[8px]">
                      {data.achievements.map((a) => (
                        <div key={a.id}>
                          <p className="font-semibold text-slate-900">{a.title}</p>
                          <p className="text-slate-500">
                            {[a.issuer, a.date].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Main Content */}
              <div className="space-y-4 p-6">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-slate-900">
                    {data.header.fullName || "Your Name"}
                  </h1>
                  {data.header.title && (
                    <p className="mt-0.5 text-[11px] font-medium" style={{ color: accent }}>
                      {data.header.title}
                    </p>
                  )}
                  <div className="mt-2 h-0.5 w-9 rounded" style={{ backgroundColor: accent }} />
                </div>

                {data.summary && (
                  <section>
                    <h2
                      className="border-b border-slate-200 pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Profile
                    </h2>
                    <p className="mt-1.5 text-[9.5px] leading-relaxed text-slate-700">
                      {data.summary}
                    </p>
                  </section>
                )}

                {data.experience.length > 0 && (
                  <section>
                    <h2
                      className="border-b border-slate-200 pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Experience
                    </h2>
                    <div className="mt-2 space-y-2.5">
                      {data.experience.map((exp) => (
                        <div key={exp.id}>
                          <div className="flex items-baseline justify-between gap-2 text-[10px]">
                            <span className="font-bold text-slate-900">{exp.role || "Role"}</span>
                            <span className="shrink-0 text-[8.5px] text-slate-500">
                              {[exp.startDate, exp.endDate].filter(Boolean).join(" – ")}
                            </span>
                          </div>
                          {exp.company && (
                            <p className="text-[9px] font-semibold" style={{ color: accent }}>
                              {exp.company}
                            </p>
                          )}
                          {exp.bullets?.some((b) => b.trim()) && (
                            <ul className="mt-1 list-disc space-y-0.5 pl-3.5 text-[9px] text-slate-700">
                              {exp.bullets
                                .filter((b) => b.trim())
                                .map((b, i) => (
                                  <li key={i}>{b}</li>
                                ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {data.projects.length > 0 && (
                  <section>
                    <h2
                      className="border-b border-slate-200 pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent }}
                    >
                      Selected Projects
                    </h2>
                    <div className="mt-2 space-y-2">
                      {data.projects.map((p) => (
                        <div key={p.id}>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[9.5px] font-bold text-slate-900">
                              {p.name || "Project"}
                            </span>
                            {p.link && (
                              <span className="text-[8px]" style={{ color: accent }}>
                                View Project
                              </span>
                            )}
                          </div>
                          {p.techStack && (
                            <p className="text-[8.5px] italic text-slate-500">{p.techStack}</p>
                          )}
                          {p.description && (
                            <p className="mt-0.5 text-[9px] text-slate-700">{p.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </div>
          ) : (
            <div className="min-h-[720px] overflow-hidden rounded-2xl border border-border bg-white text-slate-900 shadow-2xl">
              {isModern ? (
                <div
                  className="flex items-center gap-4 border-b-4 bg-slate-900 px-6 py-5 text-white"
                  style={{ borderColor: accent }}
                >
                  {showPhoto && (
                    <img
                      src={data.header.photoDataUrl}
                      alt={data.header.fullName || "Portrait"}
                      className="h-16 w-16 shrink-0 rounded-xl border-2 border-white/80 object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold tracking-tight">
                      {data.header.fullName || "Your Name"}
                    </h1>
                    {data.header.title && (
                      <p className="text-[10.5px] text-slate-300">{data.header.title}</p>
                    )}
                    <p className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[8.5px] text-slate-300">
                      {contactItems.map((c) => c.value).join("  ·  ")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-4 px-7 pt-6">
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">
                      {data.header.fullName || "Your Name"}
                    </h1>
                    {data.header.title && (
                      <p className="mt-0.5 text-xs font-medium text-slate-600">
                        {data.header.title}
                      </p>
                    )}
                    <p className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[9px] text-slate-600">
                      {contactItems.map((c) => c.value).join("  |  ")}
                    </p>
                  </div>
                  {showPhoto && (
                    <img
                      src={data.header.photoDataUrl}
                      alt={data.header.fullName || "Portrait"}
                      className="h-16 w-16 shrink-0 rounded-lg object-cover"
                    />
                  )}
                </div>
              )}

              <div className="space-y-4 px-7 py-5">
                {data.summary && (
                  <section>
                    <h2
                      className="border-b pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                    >
                      Summary
                    </h2>
                    <p className="mt-1.5 text-[9.5px] leading-relaxed text-slate-700">
                      {data.summary}
                    </p>
                  </section>
                )}

                {data.experience.length > 0 && (
                  <section>
                    <h2
                      className="border-b pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                    >
                      Experience
                    </h2>
                    <div className="mt-2 space-y-2.5">
                      {data.experience.map((exp) => (
                        <div key={exp.id}>
                          <div className="flex items-baseline justify-between gap-2 text-[10px]">
                            <span className="font-bold text-slate-900">
                              {[exp.role, exp.company].filter(Boolean).join(" — ") || "Role"}
                            </span>
                            <span className="shrink-0 text-[9px] text-slate-500">
                              {[exp.startDate, exp.endDate].filter(Boolean).join(" – ")}
                            </span>
                          </div>
                          {exp.bullets?.some((b) => b.trim()) && (
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[9.5px] text-slate-700">
                              {exp.bullets
                                .filter((b) => b.trim())
                                .map((b, i) => (
                                  <li key={i}>{b}</li>
                                ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {data.projects.length > 0 && (
                  <section>
                    <h2
                      className="border-b pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                    >
                      Selected Projects
                    </h2>
                    <div className="mt-2 space-y-2">
                      {data.projects.map((p) => (
                        <div key={p.id}>
                          <p className="text-[10px] font-bold text-slate-900">
                            {p.name || "Project"}{" "}
                            {p.techStack && (
                              <span className="text-[9px] font-normal text-slate-500">
                                ({p.techStack})
                              </span>
                            )}
                          </p>
                          {p.description && (
                            <p className="mt-0.5 text-[9.5px] text-slate-700">{p.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {data.skills.length > 0 && (
                  <section>
                    <h2
                      className="border-b pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                    >
                      Technical Skills
                    </h2>
                    <div className="mt-1.5 space-y-1 text-[9.5px]">
                      {data.skills.map((s) => (
                        <p key={s.id} className="text-slate-700">
                          {s.category && (
                            <span className="font-bold text-slate-900">{s.category}: </span>
                          )}
                          {s.items}
                        </p>
                      ))}
                    </div>
                  </section>
                )}

                {data.education.length > 0 && (
                  <section>
                    <h2
                      className="border-b pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                    >
                      Education
                    </h2>
                    <div className="mt-1.5 space-y-1.5">
                      {data.education.map((ed) => (
                        <div
                          key={ed.id}
                          className="flex items-baseline justify-between gap-2 text-[9.5px]"
                        >
                          <div>
                            <span className="font-bold text-slate-900">
                              {[ed.degree, ed.institution].filter(Boolean).join(" — ")}
                            </span>
                            {ed.details && <p className="text-slate-600">{ed.details}</p>}
                          </div>
                          {ed.date && (
                            <span className="shrink-0 text-[9px] text-slate-500">{ed.date}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {data.achievements.length > 0 && (
                  <section>
                    <h2
                      className="border-b pb-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                    >
                      Achievements &amp; Certifications
                    </h2>
                    <div className="mt-1.5 space-y-1">
                      {data.achievements.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-baseline justify-between gap-2 text-[9.5px]"
                        >
                          <span className="font-medium text-slate-800">
                            • {[a.title, a.issuer].filter(Boolean).join(" — ")}
                          </span>
                          {a.date && (
                            <span className="shrink-0 text-[9px] text-slate-500">{a.date}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
