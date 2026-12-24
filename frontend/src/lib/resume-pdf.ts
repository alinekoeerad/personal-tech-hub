import type { jsPDF as JsPDFType } from "jspdf";

export type ResumeTemplate = "executive" | "modern" | "classic";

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
  template: ResumeTemplate;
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
    photoDataUrl?: string;
    showPhoto?: boolean;
  };
  summary: string;
  experience: ResumeExperienceItem[];
  education: ResumeEducationItem[];
  skills: ResumeSkillGroup[];
  projects: ResumeProjectItem[];
  achievements: ResumeAchievementItem[];
}

export const DEFAULT_RESUME_DATA: ResumeData = {
  template: "executive",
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
    photoDataUrl: "",
    showPhoto: true,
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

export function stripMarkdown(md: string): string {
  if (!md) return "";
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/\n{2,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const HEADLINE_STOPWORDS = new Set([
  "and", "the", "for", "with", "of", "in", "software", "engineer",
  "engineering", "developer", "development", "system", "systems",
  "application", "applications", "building", "resilient",
]);

function normalizeKeywordToken(tok: string): string {
  const t = tok.toLowerCase().trim();
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) {
    return t.slice(0, -1);
  }
  return t;
}

function extractHeadlineTokens(headline: string): string[] {
  const raw = headline.toLowerCase().match(/[a-z0-9#+]+/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of raw) {
    const norm = normalizeKeywordToken(r);
    if (norm.length < 2 || HEADLINE_STOPWORDS.has(norm) || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export function sortSkillsByHeadline(
  skills: ResumeSkillGroup[],
  targetTitle: string
): ResumeSkillGroup[] {
  const tokens = extractHeadlineTokens(targetTitle);
  if (tokens.length === 0) return skills;

  const scoreGroup = (g: ResumeSkillGroup): number => {
    const catSet = new Set(
      (g.category.toLowerCase().match(/[a-z0-9#+]+/g) || []).map(normalizeKeywordToken)
    );
    const itemSet = new Set(
      (g.items.toLowerCase().match(/[a-z0-9#+]+/g) || []).map(normalizeKeywordToken)
    );
    let score = 0;
    tokens.forEach((tok, idx) => {
      const weight = Math.max(1, 20 - idx);
      if (catSet.has(tok)) score += weight * 3;
      if (itemSet.has(tok)) score += weight;
    });
    return score;
  };

  return skills
    .map((g, idx) => ({ g, idx, score: scoreGroup(g) }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((x) => x.g);
}

export function mergeResumeData(raw: Partial<ResumeData> | null | undefined): ResumeData {
  if (!raw || typeof raw !== "object") return DEFAULT_RESUME_DATA;
  const tpl: ResumeTemplate =
    raw.template === "modern" || raw.template === "classic" || raw.template === "executive"
      ? raw.template
      : "executive";
  return {
    template: tpl,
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
      photoDataUrl: raw.header?.photoDataUrl || "",
      showPhoto: raw.header?.showPhoto !== false,
    },
    summary: raw.summary || "",
    experience: Array.isArray(raw.experience) ? raw.experience : [],
    education: Array.isArray(raw.education) ? raw.education : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    projects: Array.isArray(raw.projects) ? raw.projects : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
  };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Crops a File or same-origin image URL to a crisp square JPEG data URL
 * with portrait-friendly top-weighted framing (20% from top).
 */
export async function prepareSquarePhotoDataUrl(
  source: File | string,
  size = 320
): Promise<string> {
  const objectUrl = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const img = await loadHtmlImage(objectUrl);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    const minDim = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - minDim) / 2;
    const sy = ((img.naturalHeight || img.height) - minDim) * 0.2;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.9);
  } finally {
    if (typeof source !== "string") {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Clips a square photo data URL into a circular or rounded-square transparent PNG
 * for crisp embedding inside jsPDF.
 */
async function createClippedPhotoPng(
  dataUrl: string,
  shape: "circle" | "rounded"
): Promise<string | null> {
  if (!dataUrl || typeof document === "undefined") return null;
  try {
    const img = await loadHtmlImage(dataUrl);
    const size = 320;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    if (shape === "circle") {
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    } else {
      const r = 36;
      ctx.moveTo(r, 0);
      ctx.lineTo(size - r, 0);
      ctx.quadraticCurveTo(size, 0, size, r);
      ctx.lineTo(size, size - r);
      ctx.quadraticCurveTo(size, size, size - r, size);
      ctx.lineTo(r, size);
      ctx.quadraticCurveTo(0, size, 0, size - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 0, 0, size, size);
    ctx.restore();
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("mailto:")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function cleanDisplayUrl(url: string): string {
  return url.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

interface ContactItem {
  label: string;
  value: string;
  url?: string;
}

function buildContactItems(header: ResumeData["header"]): ContactItem[] {
  const items: ContactItem[] = [];
  if (header.location.trim()) items.push({ label: "Location", value: header.location.trim() });
  if (header.email.trim()) {
    items.push({ label: "Email", value: header.email.trim(), url: `mailto:${header.email.trim()}` });
  }
  if (header.phone.trim()) items.push({ label: "Phone", value: header.phone.trim() });
  if (header.github.trim()) {
    items.push({
      label: "GitHub",
      value: cleanDisplayUrl(header.github),
      url: normalizeUrl(header.github),
    });
  }
  if (header.linkedin.trim()) {
    items.push({
      label: "LinkedIn",
      value: cleanDisplayUrl(header.linkedin),
      url: normalizeUrl(header.linkedin),
    });
  }
  if (header.website.trim()) {
    items.push({
      label: "Website",
      value: cleanDisplayUrl(header.website),
      url: normalizeUrl(header.website),
    });
  }
  return items;
}

/**
 * Packs contact items into rows that fit `maxW` without ever leaving a trailing separator.
 */
function layoutContactLines(
  doc: JsPDFType,
  items: ContactItem[],
  maxW: number,
  sep: string
): ContactItem[][] {
  const rows: ContactItem[][] = [];
  let current: ContactItem[] = [];
  let currentW = 0;
  const sepW = doc.getTextWidth(sep);

  for (const item of items) {
    const itemW = doc.getTextWidth(item.value);
    const addedW = current.length === 0 ? itemW : sepW + itemW;
    if (current.length > 0 && currentW + addedW > maxW) {
      rows.push(current);
      current = [item];
      currentW = itemW;
    } else {
      current.push(item);
      currentW += addedW;
    }
  }
  if (current.length > 0) rows.push(current);
  return rows;
}

export async function generateResumePdfBlob(data: ResumeData): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth(); // 595.28pt
  const pageH = doc.internal.pageSize.getHeight(); // 841.89pt
  const [ar, ag, ab] =
    data.template === "classic" ? [15, 23, 42] : hexToRgb(data.accentColor);

  const darkInk: [number, number, number] = [15, 23, 42];
  const bodyInk: [number, number, number] = [51, 65, 85];
  const mutedInk: [number, number, number] = [100, 116, 139];
  const ruleInk: [number, number, number] = [203, 213, 225];

  const hasPhoto = Boolean(data.header.showPhoto !== false && data.header.photoDataUrl);
  const contactItems = buildContactItems(data.header);

  if (data.template === "executive") {
    const sidebarW = 186;
    const sidePad = 24;
    const sideContentW = sidebarW - sidePad * 2;
    const mainX = sidebarW + 24;
    const mainRight = pageW - 34;
    const mainW = mainRight - mainX;

    const drawSidebarBg = () => {
      doc.setFillColor(244, 245, 248);
      doc.rect(0, 0, sidebarW, pageH, "F");
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.line(sidebarW, 0, sidebarW, pageH);
    };

    drawSidebarBg();

    // --- LEFT SIDEBAR ---
    let sidePage = 1;
    let sy = 34;

    const ensureSideSpace = (needed: number) => {
      if (sy + needed > pageH - 36) {
        sidePage += 1;
        if (sidePage > doc.getNumberOfPages()) {
          doc.addPage();
          drawSidebarBg();
        } else {
          doc.setPage(sidePage);
        }
        sy = 34;
      }
    };

    if (hasPhoto && data.header.photoDataUrl) {
      const png = await createClippedPhotoPng(data.header.photoDataUrl, "circle");
      if (png) {
        const imgSize = 86;
        const imgX = (sidebarW - imgSize) / 2;
        doc.addImage(png, "PNG", imgX, sy, imgSize, imgSize);
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(1.5);
        doc.circle(sidebarW / 2, sy + imgSize / 2, imgSize / 2 + 0.5, "S");
        doc.setDrawColor(ar, ag, ab);
        doc.setLineWidth(1.5);
        doc.circle(sidebarW / 2, sy + imgSize / 2, imgSize / 2 + 2.2, "S");
        sy += imgSize + 20;
      }
    }

    const drawSideHeading = (title: string) => {
      ensureSideSpace(30);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(ar, ag, ab);
      doc.text(title.toUpperCase(), sidePad, sy);
      sy += 4;
      doc.setDrawColor(215, 220, 228);
      doc.setLineWidth(0.6);
      doc.line(sidePad, sy, sidebarW - sidePad, sy);
      sy += 12;
    };

    if (contactItems.length > 0) {
      drawSideHeading("Contact");
      for (const item of contactItems) {
        ensureSideSpace(24);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.2);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(item.label.toUpperCase(), sidePad, sy);
        sy += 9.5;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.3);
        const valLines: string[] = doc.splitTextToSize(item.value, sideContentW);
        for (let i = 0; i < valLines.length; i++) {
          ensureSideSpace(11);
          if (item.url) {
            doc.setTextColor(ar, ag, ab);
            doc.textWithLink(valLines[i], sidePad, sy, { url: item.url });
          } else {
            doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
            doc.text(valLines[i], sidePad, sy);
          }
          sy += 10.5;
        }
        sy += 3;
      }
      sy += 8;
    }

    if (data.skills.length > 0) {
      drawSideHeading("Skills");
      for (const sk of data.skills) {
        ensureSideSpace(22);
        if (sk.category) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
          const catLines: string[] = doc.splitTextToSize(sk.category, sideContentW);
          for (const line of catLines) {
            ensureSideSpace(11);
            doc.text(line, sidePad, sy);
            sy += 10.5;
          }
        }
        if (sk.items) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(bodyInk[0], bodyInk[1], bodyInk[2]);
          const itemLines: string[] = doc.splitTextToSize(stripMarkdown(sk.items), sideContentW);
          for (const line of itemLines) {
            ensureSideSpace(11);
            doc.text(line, sidePad, sy);
            sy += 10.2;
          }
        }
        sy += 5;
      }
      sy += 6;
    }

    if (data.education.length > 0) {
      drawSideHeading("Education");
      for (const ed of data.education) {
        ensureSideSpace(28);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        const degLines: string[] = doc.splitTextToSize(ed.degree || "Degree", sideContentW);
        for (const line of degLines) {
          ensureSideSpace(11);
          doc.text(line, sidePad, sy);
          sy += 10.5;
        }
        if (ed.institution) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(bodyInk[0], bodyInk[1], bodyInk[2]);
          const instLines: string[] = doc.splitTextToSize(ed.institution, sideContentW);
          for (const line of instLines) {
            ensureSideSpace(10.5);
            doc.text(line, sidePad, sy);
            sy += 10;
          }
        }
        if (ed.date) {
          ensureSideSpace(10.5);
          doc.setFont("helvetica", "italic");
          doc.setFontSize(7.6);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          doc.text(ed.date, sidePad, sy);
          sy += 10;
        }
        const cleanDetails = stripMarkdown(ed.details || "");
        if (cleanDetails) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.6);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          const detLines: string[] = doc.splitTextToSize(cleanDetails, sideContentW);
          for (const line of detLines) {
            ensureSideSpace(10);
            doc.text(line, sidePad, sy);
            sy += 9.5;
          }
        }
        sy += 6;
      }
      sy += 4;
    }

    if (data.achievements.length > 0) {
      drawSideHeading("Certifications");
      for (const ach of data.achievements) {
        ensureSideSpace(22);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.2);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        const tLines: string[] = doc.splitTextToSize(ach.title, sideContentW);
        for (const line of tLines) {
          ensureSideSpace(10.5);
          doc.text(line, sidePad, sy);
          sy += 10;
        }
        const sub = [ach.issuer, ach.date].filter(Boolean).join(" · ");
        if (sub) {
          ensureSideSpace(10.5);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.6);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          const subLines: string[] = doc.splitTextToSize(sub, sideContentW);
          for (const line of subLines) {
            ensureSideSpace(10);
            doc.text(line, sidePad, sy);
            sy += 10;
          }
        }
        sy += 4;
      }
    }

    // --- RIGHT MAIN COLUMN ---
    let mainPage = 1;
    doc.setPage(1);
    let y = 42;
    const ensureMainSpace = (needed: number) => {
      if (y + needed > pageH - 36) {
        mainPage += 1;
        if (mainPage <= doc.getNumberOfPages()) {
          doc.setPage(mainPage);
        } else {
          doc.addPage();
          drawSidebarBg();
        }
        y = 38;
      }
    };

    const drawMainHeading = (title: string) => {
      ensureMainSpace(28);
      y += 6;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(ar, ag, ab);
      doc.text(title.toUpperCase(), mainX, y);
      y += 5;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.8);
      doc.line(mainX, y, mainRight, y);
      y += 14;
    };

    const writeMainWrapped = (
      text: string,
      x: number,
      w: number,
      fontSize: number,
      style: "normal" | "bold" | "italic",
      color: [number, number, number],
      lh = 1.42
    ) => {
      const clean = text.trim();
      if (!clean) return;
      doc.setFont("helvetica", style);
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines: string[] = doc.splitTextToSize(clean, w);
      const step = fontSize * lh;
      for (const line of lines) {
        ensureMainSpace(step + 2);
        doc.text(line, x, y);
        y += step;
      }
    };

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
    const nameLines: string[] = doc.splitTextToSize(data.header.fullName || "Your Name", mainW);
    for (const nl of nameLines) {
      doc.text(nl, mainX, y);
      y += 24;
    }

    if (data.header.title.trim()) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(ar, ag, ab);
      const titleLines: string[] = doc.splitTextToSize(data.header.title.trim(), mainW);
      for (const tl of titleLines) {
        doc.text(tl, mainX, y);
        y += 13.5;
      }
      y += 2;
    }

    doc.setFillColor(ar, ag, ab);
    doc.rect(mainX, y, 36, 2.5, "F");
    y += 16;

    const cleanSummary = stripMarkdown(data.summary);
    if (cleanSummary) {
      drawMainHeading("Profile");
      writeMainWrapped(cleanSummary, mainX, mainW, 9.3, "normal", bodyInk, 1.45);
      y += 6;
    }

    if (data.experience.length > 0) {
      drawMainHeading("Experience");
      for (const exp of data.experience) {
        ensureMainSpace(36);
        const dateStr = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        const dateW = dateStr ? doc.getTextWidth(dateStr) + 12 : 0;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.2);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        const roleLines: string[] = doc.splitTextToSize(exp.role || "Role", mainW - dateW);

        if (dateStr) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          doc.text(dateStr, mainRight - doc.getTextWidth(dateStr), y);
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.2);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        for (const rl of roleLines) {
          doc.text(rl, mainX, y);
          y += 12.5;
        }

        const sub = [exp.company, exp.location].filter(Boolean).join(" · ");
        if (sub) {
          writeMainWrapped(sub, mainX, mainW, 8.8, "bold", [ar, ag, ab], 1.35);
          y += 1.5;
        }

        for (const rawBullet of exp.bullets || []) {
          const b = stripMarkdown(rawBullet);
          if (!b) continue;
          ensureMainSpace(14);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9);
          doc.setTextColor(ar, ag, ab);
          doc.text("•", mainX + 2, y);
          writeMainWrapped(b, mainX + 12, mainW - 12, 9, "normal", bodyInk, 1.42);
          y += 1.5;
        }
        y += 7;
      }
    }

    if (data.projects.length > 0) {
      drawMainHeading("Selected Projects");
      for (const proj of data.projects) {
        ensureMainSpace(30);
        const hasLink = Boolean(proj.link.trim());
        const linkLabel = "View Project";
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.2);
        const linkW = hasLink ? doc.getTextWidth(linkLabel) + 12 : 0;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8);
        const projLines: string[] = doc.splitTextToSize(proj.name || "Project", mainW - linkW);

        if (hasLink) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.2);
          doc.setTextColor(ar, ag, ab);
          doc.textWithLink(linkLabel, mainRight - doc.getTextWidth(linkLabel), y, {
            url: normalizeUrl(proj.link),
          });
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        for (const pl of projLines) {
          doc.text(pl, mainX, y);
          y += 12;
        }

        if (proj.techStack) {
          writeMainWrapped(proj.techStack, mainX, mainW, 8.2, "italic", mutedInk, 1.32);
        }

        const cleanDesc = stripMarkdown(proj.description || "");
        if (cleanDesc) {
          writeMainWrapped(cleanDesc, mainX, mainW, 9, "normal", bodyInk, 1.4);
        }
        y += 7;
      }
    }

    return doc.output("blob");
  }

  // --- MODERN (Dark Slate Banner Header) & CLASSIC (Clean ATS Single-Column) ---
  const marginX = 42;
  const contentW = pageW - marginX * 2;
  let y = 40;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 40) {
      doc.addPage();
      y = 40;
    }
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxW: number,
    fontSize: number,
    style: "normal" | "bold" | "italic",
    color: [number, number, number],
    lh = 1.42
  ) => {
    const clean = text.trim();
    if (!clean) return;
    doc.setFont("helvetica", style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines: string[] = doc.splitTextToSize(clean, maxW);
    const step = fontSize * lh;
    for (const line of lines) {
      ensureSpace(step + 2);
      doc.text(line, x, y);
      y += step;
    }
  };

  if (data.template === "modern") {
    const imgSize = 68;
    const textStartX = hasPhoto && data.header.photoDataUrl ? marginX + imgSize + 18 : marginX;
    const bannerTextW = pageW - marginX - textStartX;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    const nameLines: string[] = doc.splitTextToSize(
      data.header.fullName || "Your Name",
      bannerTextW
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    const titleLines: string[] = data.header.title.trim()
      ? doc.splitTextToSize(data.header.title.trim(), bannerTextW)
      : [];

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    const sep = "   ·   ";
    const contactRows = layoutContactLines(doc, contactItems, bannerTextW, sep);

    const textBlockH =
      nameLines.length * 22 +
      (titleLines.length > 0 ? titleLines.length * 13.5 + 4 : 0) +
      (contactRows.length > 0 ? contactRows.length * 11.5 + 4 : 0);

    const bannerH = Math.max(104, 24 + textBlockH + 16);

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, bannerH, "F");
    doc.setFillColor(ar, ag, ab);
    doc.rect(0, bannerH, pageW, 3, "F");

    if (hasPhoto && data.header.photoDataUrl) {
      const png = await createClippedPhotoPng(data.header.photoDataUrl, "rounded");
      if (png) {
        const photoY = Math.max(18, (bannerH - imgSize) / 2);
        doc.addImage(png, "PNG", marginX, photoY, imgSize, imgSize);
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(1.5);
        doc.roundedRect(marginX, photoY, imgSize, imgSize, 8, 8, "S");
      }
    }

    let hy = 34;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(250, 250, 250);
    for (const nl of nameLines) {
      doc.text(nl, textStartX, hy);
      hy += 22;
    }

    if (titleLines.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(203, 213, 225);
      for (const tl of titleLines) {
        doc.text(tl, textStartX, hy);
        hy += 13.5;
      }
      hy += 4;
    }

    if (contactRows.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.3);
      for (const row of contactRows) {
        let cx = textStartX;
        for (let i = 0; i < row.length; i++) {
          const item = row[i];
          if (item.url) {
            doc.setTextColor(147, 197, 253);
            doc.textWithLink(item.value, cx, hy, { url: item.url });
          } else {
            doc.setTextColor(203, 213, 225);
            doc.text(item.value, cx, hy);
          }
          cx += doc.getTextWidth(item.value);
          if (i < row.length - 1) {
            doc.setTextColor(100, 116, 139);
            doc.text(sep, cx, hy);
            cx += doc.getTextWidth(sep);
          }
        }
        hy += 11.5;
      }
    }

    y = bannerH + 26;
  } else {
    // Classic ATS
    const imgSize = 62;
    const textW = hasPhoto && data.header.photoDataUrl ? contentW - imgSize - 16 : contentW;

    if (hasPhoto && data.header.photoDataUrl) {
      const png = await createClippedPhotoPng(data.header.photoDataUrl, "rounded");
      if (png) {
        doc.addImage(png, "PNG", pageW - marginX - imgSize, y - 6, imgSize, imgSize);
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
    const nameLines: string[] = doc.splitTextToSize(data.header.fullName || "Your Name", textW);
    let hy = y + 10;
    for (const nl of nameLines) {
      doc.text(nl, marginX, hy);
      hy += 22;
    }

    if (data.header.title.trim()) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.8);
      doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
      const titleLines: string[] = doc.splitTextToSize(data.header.title.trim(), textW);
      for (const tl of titleLines) {
        doc.text(tl, marginX, hy);
        hy += 14;
      }
      hy += 2;
    }

    if (contactItems.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      const sep = "  |  ";
      const contactRows = layoutContactLines(doc, contactItems, textW, sep);
      for (const row of contactRows) {
        let cx = marginX;
        for (let i = 0; i < row.length; i++) {
          const item = row[i];
          doc.setTextColor(bodyInk[0], bodyInk[1], bodyInk[2]);
          if (item.url) {
            doc.textWithLink(item.value, cx, hy, { url: item.url });
          } else {
            doc.text(item.value, cx, hy);
          }
          cx += doc.getTextWidth(item.value);
          if (i < row.length - 1) {
            doc.text(sep, cx, hy);
            cx += doc.getTextWidth(sep);
          }
        }
        hy += 12;
      }
    }

    y = Math.max(hy + 10, hasPhoto ? 112 : hy + 10);
  }

  const drawSectionHeading = (title: string) => {
    ensureSpace(28);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(ar, ag, ab);
    doc.text(title.toUpperCase(), marginX, y);
    y += 5;
    doc.setDrawColor(
      data.template === "modern" ? ar : ruleInk[0],
      data.template === "modern" ? ag : ruleInk[1],
      data.template === "modern" ? ab : ruleInk[2]
    );
    doc.setLineWidth(data.template === "modern" ? 1 : 0.75);
    doc.line(marginX, y, pageW - marginX, y);
    y += 14;
  };

  const cleanSummary = stripMarkdown(data.summary);
  if (cleanSummary) {
    drawSectionHeading("Summary");
    writeWrapped(cleanSummary, marginX, contentW, 9.4, "normal", bodyInk, 1.44);
    y += 6;
  }

  if (data.experience.length > 0) {
    drawSectionHeading("Experience");
    for (const exp of data.experience) {
      ensureSpace(34);
      const dateStr = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      const dateW = dateStr ? doc.getTextWidth(dateStr) + 12 : 0;

      const heading = [exp.role, exp.company].filter(Boolean).join(" — ") || "Role";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.3);
      const headingLines: string[] = doc.splitTextToSize(heading, contentW - dateW);

      if (dateStr) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(dateStr, pageW - marginX - doc.getTextWidth(dateStr), y);
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.3);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      for (const hl of headingLines) {
        doc.text(hl, marginX, y);
        y += 13;
      }

      if (exp.location) {
        writeWrapped(exp.location, marginX, contentW, 8.5, "italic", mutedInk, 1.32);
      }

      for (const rawBullet of exp.bullets || []) {
        const b = stripMarkdown(rawBullet);
        if (!b) continue;
        ensureSpace(14);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.2);
        doc.setTextColor(ar, ag, ab);
        doc.text("•", marginX + 3, y);
        writeWrapped(b, marginX + 14, contentW - 14, 9.2, "normal", bodyInk, 1.4);
        y += 1.5;
      }
      y += 6;
    }
  }

  if (data.projects.length > 0) {
    drawSectionHeading("Selected Projects");
    for (const proj of data.projects) {
      ensureSpace(28);
      const hasLink = Boolean(proj.link.trim());
      const linkLabel = "View Project";
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      const linkW = hasLink ? doc.getTextWidth(linkLabel) + 12 : 0;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      const projLines: string[] = doc.splitTextToSize(proj.name || "Project", contentW - linkW);

      if (hasLink) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(ar, ag, ab);
        doc.textWithLink(linkLabel, pageW - marginX - doc.getTextWidth(linkLabel), y, {
          url: normalizeUrl(proj.link),
        });
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      for (const pl of projLines) {
        doc.text(pl, marginX, y);
        y += 12.5;
      }

      if (proj.techStack) {
        writeWrapped(proj.techStack, marginX, contentW, 8.5, "italic", mutedInk, 1.32);
      }

      const cleanDesc = stripMarkdown(proj.description || "");
      if (cleanDesc) {
        writeWrapped(cleanDesc, marginX, contentW, 9.2, "normal", bodyInk, 1.38);
      }
      y += 6;
    }
  }

  if (data.skills.length > 0) {
    drawSectionHeading("Technical Skills");
    const catW = 148;
    const valX = marginX + catW + 10;
    const valW = contentW - catW - 10;
    for (const sk of data.skills) {
      if (!sk.category && !sk.items) continue;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.1);
      const catLines: string[] = sk.category
        ? doc.splitTextToSize(sk.category, catW)
        : [];
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.1);
      const itemLines: string[] = sk.items
        ? doc.splitTextToSize(stripMarkdown(sk.items), valW)
        : [];

      const rowH = Math.max(catLines.length, itemLines.length, 1) * 12.5;
      ensureSpace(rowH + 4);

      const startY = y;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.1);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      let cy = startY;
      for (const cl of catLines) {
        doc.text(cl, marginX, cy);
        cy += 12.5;
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.1);
      doc.setTextColor(bodyInk[0], bodyInk[1], bodyInk[2]);
      let iy = startY;
      for (const il of itemLines) {
        doc.text(il, valX, iy);
        iy += 12.5;
      }

      y = startY + rowH + 3;
    }
    y += 5;
  }

  if (data.education.length > 0) {
    drawSectionHeading("Education");
    for (const ed of data.education) {
      ensureSpace(26);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      const dateW = ed.date ? doc.getTextWidth(ed.date) + 12 : 0;

      const heading = [ed.degree, ed.institution].filter(Boolean).join(" — ") || "Degree";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.8);
      const headLines: string[] = doc.splitTextToSize(heading, contentW - dateW);

      if (ed.date) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(ed.date, pageW - marginX - doc.getTextWidth(ed.date), y);
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.8);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      for (const hl of headLines) {
        doc.text(hl, marginX, y);
        y += 13;
      }

      const cleanDetails = stripMarkdown(ed.details || "");
      if (cleanDetails) {
        writeWrapped(cleanDetails, marginX, contentW, 9, "normal", mutedInk, 1.36);
      }
      y += 5;
    }
  }

  if (data.achievements.length > 0) {
    drawSectionHeading("Achievements & Certifications");
    for (const ach of data.achievements) {
      ensureSpace(18);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      const dateW = ach.date ? doc.getTextWidth(ach.date) + 12 : 0;

      const label = [ach.title, ach.issuer].filter(Boolean).join(" — ");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.3);
      const labelLines: string[] = doc.splitTextToSize(`• ${label}`, contentW - 4 - dateW);

      if (ach.date) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(ach.date, pageW - marginX - doc.getTextWidth(ach.date), y);
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.3);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      for (const ll of labelLines) {
        doc.text(ll, marginX + 4, y);
        y += 13.5;
      }
    }
  }

  return doc.output("blob");
}
