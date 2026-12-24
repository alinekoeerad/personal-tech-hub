import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

export type ResumeLang = "en" | "fa";

export interface ResumeExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface ResumeEducationItem {
  id: string;
  degree: string;
  institution: string;
  date: string;
  details: string;
}

export interface ResumeSkillGroup {
  id: string;
  category: string;
  items: string;
}

export interface ResumeProjectItem {
  id: string;
  name: string;
  techStack: string;
  link: string;
  description: string;
}

export interface ResumeAchievementItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
}

export interface ResumeData {
  template: "modern" | "classic";
  accentColor: string;
  header: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    website: string;
    github: string;
    linkedin: string;
  };
  summary: string;
  experience: ResumeExperienceItem[];
  education: ResumeEducationItem[];
  skills: ResumeSkillGroup[];
  projects: ResumeProjectItem[];
  achievements: ResumeAchievementItem[];
}

export const DEFAULT_RESUME_DATA: ResumeData = {
  template: "modern",
  accentColor: "#2563EB",
  header: {
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    github: "",
    linkedin: "",
  },
  summary: "",
  experience: [],
  education: [],
  skills: [],
  projects: [],
  achievements: [],
};

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-fA-F]{6})$/.exec((hex || "").trim());
  if (!m) return [37, 99, 235];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mergeResumeData(raw: Partial<ResumeData> | null | undefined): ResumeData {
  if (!raw || typeof raw !== "object") return DEFAULT_RESUME_DATA;
  return {
    template: raw.template === "classic" ? "classic" : "modern",
    accentColor: raw.accentColor || DEFAULT_RESUME_DATA.accentColor,
    header: {
      fullName: raw.header?.fullName || "",
      title: raw.header?.title || "",
      email: raw.header?.email || "",
      phone: raw.header?.phone || "",
      location: raw.header?.location || "",
      website: raw.header?.website || "",
      github: raw.header?.github || "",
      linkedin: raw.header?.linkedin || "",
    },
    summary: raw.summary || "",
    experience: Array.isArray(raw.experience) ? raw.experience : [],
    education: Array.isArray(raw.education) ? raw.education : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    projects: Array.isArray(raw.projects) ? raw.projects : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
  };
}

export interface BilingualResumeDraft {
  en: ResumeData;
  fa: ResumeData;
}

export const DEFAULT_BILINGUAL_DRAFT: BilingualResumeDraft = {
  en: DEFAULT_RESUME_DATA,
  fa: DEFAULT_RESUME_DATA,
};

export function mergeBilingualDraft(raw: unknown): BilingualResumeDraft {
  if (!raw || typeof raw !== "object") return DEFAULT_BILINGUAL_DRAFT;
  const obj = raw as Record<string, unknown>;
  if ("en" in obj || "fa" in obj) {
    return {
      en: mergeResumeData(obj.en as Partial<ResumeData> | undefined),
      fa: mergeResumeData(obj.fa as Partial<ResumeData> | undefined),
    };
  }
  // Backward compatibility with legacy single-language ResumeData drafts
  return {
    en: mergeResumeData(obj as Partial<ResumeData>),
    fa: DEFAULT_RESUME_DATA,
  };
}

const BIDI_LATIN_RUN =
  /([A-Za-z0-9][A-Za-z0-9._/+#:-]*(?:\s+[A-Za-z0-9][A-Za-z0-9._/+#:-]*)*)/g;

export function splitBidiSegments(text: string): { text: string; isLtr: boolean }[] {
  if (!text) return [];
  const out: { text: string; isLtr: boolean }[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  BIDI_LATIN_RUN.lastIndex = 0;
  while ((match = BIDI_LATIN_RUN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push({ text: text.slice(lastIndex, match.index), isLtr: false });
    }
    out.push({ text: match[0], isLtr: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    out.push({ text: text.slice(lastIndex), isLtr: false });
  }
  return out;
}

export async function generateHtmlElementPdfBlob(element: HTMLElement): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(element, {
    scale: 3,
    useCORS: true,
    backgroundColor: "#FFFFFF",
    logging: false,
  });

  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const imgData = canvas.toDataURL("image/png");
  const imgH = (canvas.height * pageW) / canvas.width;

  let heightLeft = imgH;
  let position = 0;
  doc.addImage(imgData, "PNG", 0, position, pageW, imgH, undefined, "FAST");
  heightLeft -= pageH;

  while (heightLeft > 2) {
    position = heightLeft - imgH;
    doc.addPage();
    doc.addImage(imgData, "PNG", 0, position, pageW, imgH, undefined, "FAST");
    heightLeft -= pageH;
  }

  return doc.output("blob");
}

export function generateResumePdfBlob(data: ResumeData): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const marginTop = 44;
  const marginBottom = 42;
  const contentW = pageW - marginX * 2;

  const isModern = data.template === "modern";
  const [ar, ag, ab] = isModern ? hexToRgb(data.accentColor) : [17, 24, 39];
  const darkInk: [number, number, number] = [15, 23, 42];
  const mutedInk: [number, number, number] = [71, 85, 105];
  const ruleInk: [number, number, number] = [203, 213, 225];

  let y = marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(28);
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(ar, ag, ab);
    doc.text(title.toUpperCase(), marginX, y);
    y += 5;
    doc.setDrawColor(isModern ? ar : ruleInk[0], isModern ? ag : ruleInk[1], isModern ? ab : ruleInk[2]);
    doc.setLineWidth(isModern ? 1.1 : 0.75);
    doc.line(marginX, y, pageW - marginX, y);
    y += 14;
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxW: number,
    fontSize: number,
    style: "normal" | "bold" | "italic" = "normal",
    color: [number, number, number] = darkInk,
    lineHeight = 1.38
  ) => {
    if (!text.trim()) return;
    doc.setFont("helvetica", style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines: string[] = doc.splitTextToSize(text.trim(), maxW);
    const step = fontSize * lineHeight;
    for (const line of lines) {
      ensureSpace(step + 2);
      doc.text(line, x, y);
      y += step;
    }
  };

  // Header
  if (isModern) {
    doc.setFillColor(ar, ag, ab);
    doc.rect(marginX, y - 14, contentW, 3, "F");
    y += 6;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
  doc.text(data.header.fullName || "Your Name", marginX, y);
  y += 18;

  if (data.header.title) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    doc.setTextColor(ar, ag, ab);
    doc.text(data.header.title, marginX, y);
    y += 15;
  }

  // Contact line
  const contactItems: { label: string; url?: string }[] = [];
  if (data.header.location) contactItems.push({ label: data.header.location });
  if (data.header.email) {
    contactItems.push({ label: data.header.email, url: `mailto:${data.header.email}` });
  }
  if (data.header.phone) contactItems.push({ label: data.header.phone });
  if (data.header.github) {
    contactItems.push({
      label: data.header.github.replace(/^https?:\/\//i, ""),
      url: data.header.github.startsWith("http")
        ? data.header.github
        : `https://${data.header.github}`,
    });
  }
  if (data.header.linkedin) {
    contactItems.push({
      label: data.header.linkedin.replace(/^https?:\/\//i, ""),
      url: data.header.linkedin.startsWith("http")
        ? data.header.linkedin
        : `https://${data.header.linkedin}`,
    });
  }
  if (data.header.website) {
    contactItems.push({
      label: data.header.website.replace(/^https?:\/\//i, ""),
      url: data.header.website.startsWith("http")
        ? data.header.website
        : `https://${data.header.website}`,
    });
  }

  if (contactItems.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
    let cx = marginX;
    for (let i = 0; i < contactItems.length; i++) {
      const item = contactItems[i];
      const sep = i < contactItems.length - 1 ? "  |  " : "";
      const itemW = doc.getTextWidth(item.label);
      const sepW = doc.getTextWidth(sep);
      if (cx + itemW > pageW - marginX) {
        cx = marginX;
        y += 12;
      }
      if (item.url) {
        doc.setTextColor(ar, ag, ab);
        doc.textWithLink(item.label, cx, y, { url: item.url });
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
      } else {
        doc.text(item.label, cx, y);
      }
      cx += itemW;
      if (sep) {
        doc.text(sep, cx, y);
        cx += sepW;
      }
    }
    y += 14;
  }

  // Summary
  if (data.summary.trim()) {
    drawSectionHeading("Summary");
    writeWrapped(data.summary, marginX, contentW, 9.5, "normal", darkInk);
    y += 4;
  }

  // Experience
  if (data.experience.length > 0) {
    drawSectionHeading("Experience");
    for (const exp of data.experience) {
      ensureSpace(34);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      const leftTitle = [exp.role, exp.company].filter(Boolean).join(" — ");
      doc.text(leftTitle || "Role", marginX, y);

      const dateStr = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
      if (dateStr) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        const dw = doc.getTextWidth(dateStr);
        doc.text(dateStr, pageW - marginX - dw, y);
      }
      y += 13;

      if (exp.location) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(exp.location, marginX, y);
        y += 12;
      }

      for (const b of exp.bullets || []) {
        if (!b.trim()) continue;
        ensureSpace(14);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        doc.text("•", marginX + 4, y);
        writeWrapped(b, marginX + 15, contentW - 15, 9.5, "normal", darkInk, 1.34);
      }
      y += 6;
    }
  }

  // Selected Projects
  if (data.projects.length > 0) {
    drawSectionHeading("Selected Projects");
    for (const proj of data.projects) {
      ensureSpace(28);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      const titleText = proj.name || "Project";
      doc.text(titleText, marginX, y);

      if (proj.techStack) {
        const tw = doc.getTextWidth(titleText);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(`  (${proj.techStack})`, marginX + tw, y);
      }

      if (proj.link) {
        const linkLabel = "Link";
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(ar, ag, ab);
        const lw = doc.getTextWidth(linkLabel);
        const url = proj.link.startsWith("http") ? proj.link : `https://${proj.link}`;
        doc.textWithLink(linkLabel, pageW - marginX - lw, y, { url });
      }
      y += 13;

      if (proj.description) {
        writeWrapped(proj.description, marginX, contentW, 9.3, "normal", darkInk, 1.34);
      }
      y += 5;
    }
  }

  // Skills
  if (data.skills.length > 0) {
    drawSectionHeading("Technical Skills");
    for (const sk of data.skills) {
      if (!sk.category && !sk.items) continue;
      ensureSpace(16);
      const label = sk.category ? `${sk.category}: ` : "";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      const lw = doc.getTextWidth(label);
      if (label) doc.text(label, marginX, y);
      writeWrapped(sk.items || "", marginX + lw, contentW - lw, 9.5, "normal", mutedInk, 1.32);
      y += 2;
    }
    y += 4;
  }

  // Education
  if (data.education.length > 0) {
    drawSectionHeading("Education");
    for (const ed of data.education) {
      ensureSpace(26);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      doc.text([ed.degree, ed.institution].filter(Boolean).join(" — "), marginX, y);

      if (ed.date) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        const dw = doc.getTextWidth(ed.date);
        doc.text(ed.date, pageW - marginX - dw, y);
      }
      y += 13;
      if (ed.details) {
        writeWrapped(ed.details, marginX, contentW, 9.2, "normal", mutedInk, 1.32);
      }
      y += 4;
    }
  }

  // Achievements
  if (data.achievements.length > 0) {
    drawSectionHeading("Achievements & Certifications");
    for (const ach of data.achievements) {
      ensureSpace(18);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      const label = [ach.title, ach.issuer].filter(Boolean).join(" — ");
      doc.text(`• ${label}`, marginX + 4, y);
      if (ach.date) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        const dw = doc.getTextWidth(ach.date);
        doc.text(ach.date, pageW - marginX - dw, y);
      }
      y += 14;
    }
  }

  return doc.output("blob");
}
