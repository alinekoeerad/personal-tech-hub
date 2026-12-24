"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Import,
  Languages,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import {
  BilingualResumeDraft,
  DEFAULT_BILINGUAL_DRAFT,
  generateHtmlElementPdfBlob,
  generateResumePdfBlob,
  mergeBilingualDraft,
  mergeResumeData,
  ResumeData,
  ResumeLang,
  splitBidiSegments,
} from "@/lib/resume-pdf";
import { useToast } from "@/components/ui/ToastProvider";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function BidiText({ text, isRtl }: { text: string; isRtl: boolean }) {
  if (!isRtl) return <>{text}</>;
  const segments = splitBidiSegments(text);
  return (
    <>
      {segments.map((seg, i) =>
        seg.isLtr ? (
          <bdi key={i} dir="ltr" className="[unicode-bidi:isolate]">
            {seg.text}
          </bdi>
        ) : (
          <Fragment key={i}>{seg.text}</Fragment>
        )
      )}
    </>
  );
}

export default function AdminResumeBuilderPage() {
  const toast = useToast();
  const previewRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState<BilingualResumeDraft>(DEFAULT_BILINGUAL_DRAFT);
  const [activeLang, setActiveLang] = useState<ResumeLang>("en");
  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [publishingLang, setPublishingLang] = useState<ResumeLang | null>(null);
  const [downloadingLang, setDownloadingLang] = useState<ResumeLang | null>(null);
  const [hasPublishedEn, setHasPublishedEn] = useState(false);
  const [hasPublishedFa, setHasPublishedFa] = useState(false);
  const [openSection, setOpenSection] = useState<string>("header");

  const data = draft[activeLang];
  const isRtl = activeLang === "fa";

  const updateCurrentData = useCallback(
    (updater: (prev: ResumeData) => ResumeData) => {
      setDraft((prev) => ({
        ...prev,
        [activeLang]: updater(prev[activeLang]),
      }));
    },
    [activeLang]
  );

  const loadDraft = useCallback(async () => {
    setLoading(true);
    try {
      const [draftRes, pubRes] = await Promise.all([
        apiFetch<{ resume_data: unknown }>("/api/v1/admin/content/resume-draft"),
        apiFetch<{ profile: { has_resume?: boolean; has_resume_fa?: boolean } }>(
          "/api/v1/public/portfolio"
        ).catch(() => null),
      ]);
      if (draftRes?.resume_data && typeof draftRes.resume_data === "object") {
        setDraft(mergeBilingualDraft(draftRes.resume_data));
      }
      if (pubRes?.profile) {
        setHasPublishedEn(Boolean(pubRes.profile.has_resume));
        setHasPublishedFa(Boolean(pubRes.profile.has_resume_fa));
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

  async function importFromPortfolio() {
    try {
      const pub = await apiFetch<{
        profile: {
          full_name: string;
          headline: string;
          bio_markdown: string;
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

      const exp = (pub.entries || [])
        .filter((e) => e.entry_type === "experience")
        .map((e) => ({
          id: e.id || uid(),
          role: e.title,
          company: e.subtitle,
          location: "",
          startDate: "",
          endDate: "",
          bullets: e.description ? [e.description] : [],
        }));

      const edu = (pub.entries || [])
        .filter((e) => e.entry_type === "education")
        .map((e) => ({
          id: e.id || uid(),
          degree: e.title,
          institution: e.subtitle,
          date: "",
          details: e.description || "",
        }));

      const skills = (pub.entries || [])
        .filter((e) => e.entry_type === "skill")
        .map((e) => ({
          id: e.id || uid(),
          category: e.title,
          items: e.description || e.subtitle || "",
        }));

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
        description: p.description || "",
      }));

      updateCurrentData((prev) => ({
        ...prev,
        header: {
          ...prev.header,
          fullName: pub.profile?.full_name || prev.header.fullName,
          title: pub.profile?.headline || prev.header.title,
          email: pub.profile?.social_links?.email || prev.header.email,
          github: pub.profile?.social_links?.github || prev.header.github,
          linkedin: pub.profile?.social_links?.linkedin || prev.header.linkedin,
          website: pub.profile?.social_links?.website || prev.header.website,
        },
        summary: pub.profile?.bio_markdown || prev.summary,
        experience: exp.length > 0 ? exp : prev.experience,
        education: edu.length > 0 ? edu : prev.education,
        skills: skills.length > 0 ? skills : prev.skills,
        projects: projects.length > 0 ? projects : prev.projects,
        achievements: achievements.length > 0 ? achievements : prev.achievements,
      }));
      toast.success("Imported profile, entries, and projects into current tab.");
    } catch {
      toast.error("Failed to import portfolio data");
    }
  }

  async function handleTranslate() {
    const targetLang: ResumeLang = activeLang === "en" ? "fa" : "en";
    setTranslating(true);
    try {
      const res = await apiFetch<{ data: Partial<ResumeData>; provider: string }>(
        "/api/v1/admin/content/resume-translate",
        {
          method: "POST",
          body: JSON.stringify({
            source_lang: activeLang,
            target_lang: targetLang,
            data,
          }),
        }
      );
      const translated = mergeResumeData(res.data);
      setDraft((prev) => ({
        ...prev,
        [targetLang]: translated,
      }));
      setActiveLang(targetLang);
      toast.success(
        `Translated to ${targetLang === "fa" ? "Persian (FA)" : "English (EN)"} via ${
          res.provider === "gemini" ? "Gemini AI" : "translator"
        }. Review and publish when ready.`
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Translation failed");
    } finally {
      setTranslating(false);
    }
  }

  async function saveDraft() {
    setSavingDraft(true);
    try {
      await apiFetch("/api/v1/admin/content/resume-draft", {
        method: "PUT",
        body: JSON.stringify({ resume_data: draft }),
      });
      toast.success("Bilingual resume draft saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save draft");
    } finally {
      setSavingDraft(false);
    }
  }

  async function buildPdfBlobForLang(lang: ResumeLang): Promise<Blob> {
    if (lang === "en") {
      return generateResumePdfBlob(draft.en);
    }
    if (!previewRef.current) {
      throw new Error("Persian preview sheet not mounted");
    }
    return generateHtmlElementPdfBlob(previewRef.current);
  }

  async function downloadPdf(lang: ResumeLang) {
    if (lang === "fa" && activeLang !== "fa") {
      setActiveLang("fa");
      await new Promise((r) => setTimeout(r, 80));
    }
    setDownloadingLang(lang);
    try {
      const blob = await buildPdfBlobForLang(lang);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = (draft[lang].header.fullName || "resume")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      a.href = url;
      a.download = `${slug || "resume"}-${lang}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate PDF");
    } finally {
      setDownloadingLang(null);
    }
  }

  async function publishToWebsite(lang: ResumeLang) {
    if (lang === "fa" && activeLang !== "fa") {
      setActiveLang("fa");
      await new Promise((r) => setTimeout(r, 100));
    }
    setPublishingLang(lang);
    try {
      await apiFetch("/api/v1/admin/content/resume-draft", {
        method: "PUT",
        body: JSON.stringify({ resume_data: draft }),
      });

      const blob = await buildPdfBlobForLang(lang);
      const file = new File([blob], `resume-${lang}.pdf`, { type: "application/pdf" });
      const form = new FormData();
      form.append("file", file);

      const res = await fetch(`/api/v1/admin/content/resume?lang=${lang}`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      if (lang === "fa") setHasPublishedFa(true);
      else setHasPublishedEn(true);
      toast.success(
        `${lang === "fa" ? "Persian (FA)" : "English (EN)"} Resume PDF published to website!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish Resume PDF");
    } finally {
      setPublishingLang(null);
    }
  }

  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? "" : key));
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted">Loading Resume Builder...</div>;
  }

  const isModern = data.template === "modern";
  const accent = isModern ? data.accentColor : "#111827";

  const labels = isRtl
    ? {
        summary: "خلاصه حرفه‌ای",
        experience: "سوابق کاری",
        projects: "پروژه‌های منتخب",
        skills: "مهارت‌های فنی",
        education: "تحصیلات",
        achievements: "افتخارات و گواهینامه‌ها",
      }
    : {
        summary: "Summary",
        experience: "Experience",
        projects: "Selected Projects",
        skills: "Technical Skills",
        education: "Education",
        achievements: "Achievements & Certifications",
      };

  const fieldDir = isRtl ? "rtl" : "ltr";
  const fieldFont = isRtl ? "font-fa" : "";

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="admin-card space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-primary">
                Bilingual Resume Builder
              </h2>
              <p className="text-xs text-muted">
                Build English &amp; Persian A4 resumes, auto-translate on demand, and publish
                separately.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Switcher */}
            <div className="inline-flex rounded-xl border border-border bg-canvas p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveLang("en")}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  activeLang === "en"
                    ? "bg-accent text-white"
                    : "text-muted hover:text-primary"
                }`}
              >
                English (EN)
              </button>
              <button
                type="button"
                onClick={() => setActiveLang("fa")}
                className={`font-fa rounded-lg px-3 py-1.5 font-medium transition ${
                  activeLang === "fa"
                    ? "bg-accent text-white"
                    : "text-muted hover:text-primary"
                }`}
              >
                فارسی (FA)
              </button>
            </div>

            <button
              type="button"
              disabled={translating}
              onClick={handleTranslate}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent/15 px-3.5 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>
                {translating
                  ? "Translating..."
                  : activeLang === "en"
                    ? "Translate to Persian (FA)"
                    : "Translate to English (EN)"}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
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
              <span>{savingDraft ? "Saving..." : "Save Both Drafts"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloadingLang !== null}
              onClick={() => downloadPdf(activeLang)}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 text-xs font-medium text-primary hover:border-accent/40 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {downloadingLang === activeLang
                  ? "Generating..."
                  : `Download ${activeLang.toUpperCase()} PDF`}
              </span>
            </button>

            <button
              type="button"
              disabled={publishingLang !== null}
              onClick={() => publishToWebsite(activeLang)}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent/90 disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4" />
              <span>
                {publishingLang === activeLang
                  ? "Publishing..."
                  : `Publish ${activeLang.toUpperCase()} to Website`}
              </span>
            </button>

            {hasPublishedEn && (
              <a
                href="/api/v1/public/resume?lang=en"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1 rounded-xl border border-healthy/30 bg-healthy/10 px-2.5 py-2 font-mono text-[11px] text-healthy hover:bg-healthy/20"
              >
                <span>Live EN</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {hasPublishedFa && (
              <a
                href="/api/v1/public/resume?lang=fa"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1 rounded-xl border border-healthy/30 bg-healthy/10 px-2.5 py-2 font-mono text-[11px] text-healthy hover:bg-healthy/20"
              >
                <span>Live FA</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Split Screen Workspace */}
      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr] xl:items-start">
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
                  <label className="mb-1.5 block text-xs font-medium text-muted">Template</label>
                  <select
                    value={data.template}
                    onChange={(e) =>
                      updateCurrentData((prev) => ({
                        ...prev,
                        template: e.target.value as "modern" | "classic",
                      }))
                    }
                    className="input-field"
                  >
                    <option value="modern">Modern Clean (Accent Header)</option>
                    <option value="classic">Classic ATS (Monochrome)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Accent Color (Modern)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={data.accentColor}
                      onChange={(e) =>
                        updateCurrentData((prev) => ({
                          ...prev,
                          accentColor: e.target.value.toUpperCase(),
                        }))
                      }
                      disabled={data.template === "classic"}
                      className="h-9 w-11 cursor-pointer rounded-lg border border-border bg-transparent p-0 disabled:opacity-40"
                    />
                    <input
                      type="text"
                      value={data.accentColor}
                      onChange={(e) =>
                        updateCurrentData((prev) => ({ ...prev, accentColor: e.target.value }))
                      }
                      disabled={data.template === "classic"}
                      className="input-field font-mono text-xs uppercase disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Header & Contact */}
          <div className="admin-card rounded-2xl p-4">
            <button
              type="button"
              onClick={() => toggleSection("header")}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm font-semibold text-primary">Header &amp; Contact</span>
              {openSection === "header" ? (
                <ChevronUp className="h-4 w-4 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" />
              )}
            </button>
            {openSection === "header" && (
              <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                <input
                  type="text"
                  dir={fieldDir}
                  value={data.header.fullName}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, fullName: e.target.value },
                    }))
                  }
                  placeholder={isRtl ? "نام و نام خانوادگی" : "Full Name"}
                  className={`input-field ${fieldFont}`}
                />
                <input
                  type="text"
                  dir={fieldDir}
                  value={data.header.title}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, title: e.target.value },
                    }))
                  }
                  placeholder={isRtl ? "عنوان شغلی" : "Target Title"}
                  className={`input-field ${fieldFont}`}
                />
                <input
                  type="email"
                  dir="ltr"
                  value={data.header.email}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, email: e.target.value },
                    }))
                  }
                  placeholder="Email"
                  className="input-field font-mono text-xs"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={data.header.phone}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, phone: e.target.value },
                    }))
                  }
                  placeholder="Phone (optional)"
                  className="input-field font-mono text-xs"
                />
                <input
                  type="text"
                  dir={fieldDir}
                  value={data.header.location}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, location: e.target.value },
                    }))
                  }
                  placeholder={isRtl ? "موقعیت مکانی" : "Location (e.g. Tehran / Remote)"}
                  className={`input-field ${fieldFont}`}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={data.header.website}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, website: e.target.value },
                    }))
                  }
                  placeholder="Website URL"
                  className="input-field font-mono text-xs"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={data.header.github}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, github: e.target.value },
                    }))
                  }
                  placeholder="GitHub URL"
                  className="input-field font-mono text-xs"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={data.header.linkedin}
                  onChange={(e) =>
                    updateCurrentData((p) => ({
                      ...p,
                      header: { ...p.header, linkedin: e.target.value },
                    }))
                  }
                  placeholder="LinkedIn URL"
                  className="input-field font-mono text-xs"
                />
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
              <div className="mt-4 border-t border-border pt-4">
                <textarea
                  rows={4}
                  dir={fieldDir}
                  value={data.summary}
                  onChange={(e) => updateCurrentData((p) => ({ ...p, summary: e.target.value }))}
                  placeholder={
                    isRtl
                      ? "خلاصه حرفه‌ای ۲ تا ۳ خطی از سوابق مهندسی..."
                      : "Concise 2-3 sentence summary of your engineering background..."
                  }
                  className={`input-field ${fieldFont}`}
                />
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
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentData((p) => ({
                            ...p,
                            experience: p.experience.filter((item) => item.id !== exp.id),
                          }))
                        }
                        className="text-muted hover:text-critical"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        dir={fieldDir}
                        value={exp.role}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, role: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "عنوان شغلی" : "Role / Title"}
                        className={`input-field ${fieldFont}`}
                      />
                      <input
                        type="text"
                        dir={fieldDir}
                        value={exp.company}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, company: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "شرکت / سازمان" : "Company"}
                        className={`input-field ${fieldFont}`}
                      />
                      <input
                        type="text"
                        dir={fieldDir}
                        value={exp.startDate}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, startDate: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "شروع" : "Start (e.g. Jan 2023)"}
                        className={`input-field ${fieldFont}`}
                      />
                      <input
                        type="text"
                        dir={fieldDir}
                        value={exp.endDate}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, endDate: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "پایان" : "End (e.g. Present)"}
                        className={`input-field ${fieldFont}`}
                      />
                    </div>
                    <textarea
                      rows={3}
                      dir={fieldDir}
                      value={(exp.bullets || []).join("\n")}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          experience: p.experience.map((it) =>
                            it.id === exp.id
                              ? { ...it, bullets: e.target.value.split("\n") }
                              : it
                          ),
                        }))
                      }
                      placeholder={
                        isRtl ? "هر دستاورد در یک خط..." : "One bullet point per line..."
                      }
                      className={`input-field text-xs ${fieldFont}`}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentData((p) => ({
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
                {data.skills.map((sk) => (
                  <div key={sk.id} className="flex items-start gap-2">
                    <input
                      type="text"
                      dir={fieldDir}
                      value={sk.category}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          skills: p.skills.map((it) =>
                            it.id === sk.id ? { ...it, category: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder={isRtl ? "دسته (مثلاً بک‌اند)" : "Category"}
                      className={`input-field w-40 ${fieldFont}`}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={sk.items}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          skills: p.skills.map((it) =>
                            it.id === sk.id ? { ...it, items: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Go, Python, PostgreSQL, Docker"
                      className="input-field flex-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentData((p) => ({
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
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentData((p) => ({
                      ...p,
                      skills: [...p.skills, { id: uid(), category: "", items: "" }],
                    }))
                  }
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-2 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Skill Group
                </button>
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
                {data.projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="space-y-2.5 rounded-xl border border-border bg-canvas/60 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir={fieldDir}
                        value={proj.name}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            projects: p.projects.map((it) =>
                              it.id === proj.id ? { ...it, name: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "نام پروژه" : "Project Name"}
                        className={`input-field flex-1 ${fieldFont}`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentData((p) => ({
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
                        dir="ltr"
                        value={proj.techStack}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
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
                        dir="ltr"
                        value={proj.link}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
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
                      dir={fieldDir}
                      value={proj.description}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          projects: p.projects.map((it) =>
                            it.id === proj.id ? { ...it, description: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder={isRtl ? "توضیح کوتاه دستاورد پروژه" : "Short impact description"}
                      className={`input-field text-xs ${fieldFont}`}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentData((p) => ({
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
                {data.education.map((ed) => (
                  <div
                    key={ed.id}
                    className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir={fieldDir}
                        value={ed.degree}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === ed.id ? { ...it, degree: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "مقطع و رشته" : "Degree"}
                        className={`input-field flex-1 ${fieldFont}`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentData((p) => ({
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
                        dir={fieldDir}
                        value={ed.institution}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === ed.id ? { ...it, institution: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "دانشگاه" : "University / Institution"}
                        className={`input-field ${fieldFont}`}
                      />
                      <input
                        type="text"
                        dir={fieldDir}
                        value={ed.date}
                        onChange={(e) =>
                          updateCurrentData((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === ed.id ? { ...it, date: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder={isRtl ? "تاریخ" : "Dates (e.g. 2019–2023)"}
                        className={`input-field ${fieldFont}`}
                      />
                    </div>
                    <input
                      type="text"
                      dir={fieldDir}
                      value={ed.details}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          education: p.education.map((it) =>
                            it.id === ed.id ? { ...it, details: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder={isRtl ? "توضیحات (اختیاری)" : "Honors / GPA / Thesis (optional)"}
                      className={`input-field text-xs ${fieldFont}`}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentData((p) => ({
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
                {data.achievements.map((ach) => (
                  <div key={ach.id} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      dir={fieldDir}
                      value={ach.title}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          achievements: p.achievements.map((it) =>
                            it.id === ach.id ? { ...it, title: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder={isRtl ? "عنوان" : "Title"}
                      className={`input-field min-w-[160px] flex-1 ${fieldFont}`}
                    />
                    <input
                      type="text"
                      dir={fieldDir}
                      value={ach.issuer}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          achievements: p.achievements.map((it) =>
                            it.id === ach.id ? { ...it, issuer: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder={isRtl ? "صادرکننده" : "Issuer"}
                      className={`input-field w-36 ${fieldFont}`}
                    />
                    <input
                      type="text"
                      dir={fieldDir}
                      value={ach.date}
                      onChange={(e) =>
                        updateCurrentData((p) => ({
                          ...p,
                          achievements: p.achievements.map((it) =>
                            it.id === ach.id ? { ...it, date: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder={isRtl ? "سال" : "Year"}
                      className={`input-field w-24 ${fieldFont}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentData((p) => ({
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
                    updateCurrentData((p) => ({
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
              Live A4 Preview ({activeLang.toUpperCase()})
            </span>
            <span className="font-mono text-[11px] text-muted">
              {isModern ? "Modern Clean" : "Classic ATS"}
            </span>
          </div>

          <div
            ref={previewRef}
            dir={isRtl ? "rtl" : "ltr"}
            className={`overflow-hidden rounded-2xl border border-border bg-white p-7 text-slate-900 shadow-2xl ${
              isRtl ? "font-fa" : ""
            }`}
          >
            {isModern && (
              <div className="mb-3 h-1 w-full rounded" style={{ backgroundColor: accent }} />
            )}

            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              <BidiText text={data.header.fullName || (isRtl ? "نام و نام خانوادگی" : "Your Name")} isRtl={isRtl} />
            </h1>
            {data.header.title && (
              <p className="mt-0.5 text-xs font-medium" style={{ color: accent }}>
                <BidiText text={data.header.title} isRtl={isRtl} />
              </p>
            )}

            <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-slate-600">
              {data.header.location && (
                <span>
                  <BidiText text={data.header.location} isRtl={isRtl} />
                </span>
              )}
              {data.header.email && (
                <bdi dir="ltr" className="[unicode-bidi:isolate]">
                  {data.header.email}
                </bdi>
              )}
              {data.header.phone && (
                <bdi dir="ltr" className="[unicode-bidi:isolate]">
                  {data.header.phone}
                </bdi>
              )}
              {data.header.github && (
                <bdi dir="ltr" className="[unicode-bidi:isolate]">
                  {data.header.github.replace(/^https?:\/\//i, "")}
                </bdi>
              )}
              {data.header.linkedin && (
                <bdi dir="ltr" className="[unicode-bidi:isolate]">
                  {data.header.linkedin.replace(/^https?:\/\//i, "")}
                </bdi>
              )}
              {data.header.website && (
                <bdi dir="ltr" className="[unicode-bidi:isolate]">
                  {data.header.website.replace(/^https?:\/\//i, "")}
                </bdi>
              )}
            </div>

            {data.summary && (
              <section className="mt-4">
                <h2
                  className="border-b pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                >
                  {labels.summary}
                </h2>
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-700">
                  <BidiText text={data.summary} isRtl={isRtl} />
                </p>
              </section>
            )}

            {data.experience.length > 0 && (
              <section className="mt-4">
                <h2
                  className="border-b pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                >
                  {labels.experience}
                </h2>
                <div className="mt-2 space-y-2.5">
                  {data.experience.map((exp) => (
                    <div key={exp.id}>
                      <div className="flex items-baseline justify-between gap-2 text-[10.5px]">
                        <span className="font-bold text-slate-900">
                          <BidiText
                            text={[exp.role, exp.company].filter(Boolean).join(" — ") || "Role"}
                            isRtl={isRtl}
                          />
                        </span>
                        <span className="shrink-0 text-[9.5px] text-slate-500">
                          <BidiText
                            text={[exp.startDate, exp.endDate].filter(Boolean).join(" – ")}
                            isRtl={isRtl}
                          />
                        </span>
                      </div>
                      {exp.bullets?.some((b) => b.trim()) && (
                        <ul className="mt-1 list-disc space-y-0.5 ps-4 text-[10px] text-slate-700">
                          {exp.bullets
                            .filter((b) => b.trim())
                            .map((b, i) => (
                              <li key={i}>
                                <BidiText text={b} isRtl={isRtl} />
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {data.projects.length > 0 && (
              <section className="mt-4">
                <h2
                  className="border-b pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                >
                  {labels.projects}
                </h2>
                <div className="mt-2 space-y-2">
                  {data.projects.map((p) => (
                    <div key={p.id}>
                      <p className="text-[10.5px] font-bold text-slate-900">
                        <BidiText text={p.name || "Project"} isRtl={isRtl} />{" "}
                        {p.techStack && (
                          <bdi
                            dir="ltr"
                            className="text-[9.5px] font-normal text-slate-500 [unicode-bidi:isolate]"
                          >
                            ({p.techStack})
                          </bdi>
                        )}
                      </p>
                      {p.description && (
                        <p className="mt-0.5 text-[10px] text-slate-700">
                          <BidiText text={p.description} isRtl={isRtl} />
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {data.skills.length > 0 && (
              <section className="mt-4">
                <h2
                  className="border-b pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                >
                  {labels.skills}
                </h2>
                <div className="mt-1.5 space-y-1 text-[10px]">
                  {data.skills.map((s) => (
                    <p key={s.id} className="text-slate-700">
                      {s.category && (
                        <span className="font-bold text-slate-900">
                          <BidiText text={s.category} isRtl={isRtl} />:{" "}
                        </span>
                      )}
                      <bdi dir="ltr" className="[unicode-bidi:isolate]">
                        {s.items}
                      </bdi>
                    </p>
                  ))}
                </div>
              </section>
            )}

            {data.education.length > 0 && (
              <section className="mt-4">
                <h2
                  className="border-b pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                >
                  {labels.education}
                </h2>
                <div className="mt-1.5 space-y-1.5">
                  {data.education.map((ed) => (
                    <div
                      key={ed.id}
                      className="flex items-baseline justify-between gap-2 text-[10px]"
                    >
                      <div>
                        <span className="font-bold text-slate-900">
                          <BidiText
                            text={[ed.degree, ed.institution].filter(Boolean).join(" — ")}
                            isRtl={isRtl}
                          />
                        </span>
                        {ed.details && (
                          <p className="text-slate-600">
                            <BidiText text={ed.details} isRtl={isRtl} />
                          </p>
                        )}
                      </div>
                      {ed.date && (
                        <span className="shrink-0 text-[9.5px] text-slate-500">
                          <BidiText text={ed.date} isRtl={isRtl} />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {data.achievements.length > 0 && (
              <section className="mt-4">
                <h2
                  className="border-b pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: isModern ? accent : "#CBD5E1" }}
                >
                  {labels.achievements}
                </h2>
                <div className="mt-1.5 space-y-1">
                  {data.achievements.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-baseline justify-between gap-2 text-[10px]"
                    >
                      <span className="font-medium text-slate-800">
                        •{" "}
                        <BidiText
                          text={[a.title, a.issuer].filter(Boolean).join(" — ")}
                          isRtl={isRtl}
                        />
                      </span>
                      {a.date && (
                        <span className="shrink-0 text-[9.5px] text-slate-500">
                          <BidiText text={a.date} isRtl={isRtl} />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
