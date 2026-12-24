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

function buildContactItems(header: ResumeData["header"]): { label: string; value: string; url?: string }[] {
  const items: { label: string; value: string; url?: string }[] = [];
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
        doc.setDrawColor(ar, ag, ab);
        doc.setLineWidth(1.5);
        doc.circle(sidebarW / 2, sy + imgSize / 2, imgSize / 2 + 2.5, "S");
        doc.addImage(png, "PNG", imgX, sy, imgSize, imgSize);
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

    const contactItems = buildContactItems(data.header);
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
          if (item.url && i === 0) {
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
          const itemLines: string[] = doc.splitTextToSize(sk.items, sideContentW);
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
        if (ed.details) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.6);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          const detLines: string[] = doc.splitTextToSize(ed.details, sideContentW);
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
          doc.text(sub, sidePad, sy);
          sy += 10;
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
      if (!text.trim()) return;
      doc.setFont("helvetica", style);
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines: string[] = doc.splitTextToSize(text.trim(), w);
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

    if (data.header.title) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(ar, ag, ab);
      doc.text(data.header.title, mainX, y);
      y += 10;
    }

    doc.setFillColor(ar, ag, ab);
    doc.rect(mainX, y, 36, 2.5, "F");
    y += 16;

    if (data.summary.trim()) {
      drawMainHeading("Profile");
      writeMainWrapped(data.summary, mainX, mainW, 9.3, "normal", bodyInk, 1.45);
      y += 6;
    }

    if (data.experience.length > 0) {
      drawMainHeading("Experience");
      for (const exp of data.experience) {
        ensureMainSpace(36);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.2);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        doc.text(exp.role || "Role", mainX, y);

        const dateStr = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
        if (dateStr) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          const dw = doc.getTextWidth(dateStr);
          doc.text(dateStr, mainRight - dw, y);
        }
        y += 12.5;

        const sub = [exp.company, exp.location].filter(Boolean).join(" · ");
        if (sub) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.8);
          doc.setTextColor(ar, ag, ab);
          doc.text(sub, mainX, y);
          y += 13;
        }

        for (const b of exp.bullets || []) {
          if (!b.trim()) continue;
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
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8);
        doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
        doc.text(proj.name || "Project", mainX, y);

        if (proj.link.trim()) {
          const linkLabel = "View Project";
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.2);
          doc.setTextColor(ar, ag, ab);
          const lw = doc.getTextWidth(linkLabel);
          doc.textWithLink(linkLabel, mainRight - lw, y, { url: normalizeUrl(proj.link) });
        }
        y += 12;

        if (proj.techStack) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(8.2);
          doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
          doc.text(proj.techStack, mainX, y);
          y += 11.5;
        }

        if (proj.description) {
          writeMainWrapped(proj.description, mainX, mainW, 9, "normal", bodyInk, 1.4);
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
    if (!text.trim()) return;
    doc.setFont("helvetica", style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines: string[] = doc.splitTextToSize(text.trim(), maxW);
    const step = fontSize * lh;
    for (const line of lines) {
      ensureSpace(step + 2);
      doc.text(line, x, y);
      y += step;
    }
  };

  const contactItems = buildContactItems(data.header);

  if (data.template === "modern") {
    const bannerH = 104;
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, bannerH, "F");
    doc.setFillColor(ar, ag, ab);
    doc.rect(0, bannerH, pageW, 3, "F");

    let textStartX = marginX;
    if (hasPhoto && data.header.photoDataUrl) {
      const png = await createClippedPhotoPng(data.header.photoDataUrl, "rounded");
      if (png) {
        const imgSize = 68;
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(1.5);
        doc.roundedRect(marginX, 18, imgSize, imgSize, 8, 8, "S");
        doc.addImage(png, "PNG", marginX, 18, imgSize, imgSize);
        textStartX = marginX + imgSize + 18;
      }
    }

    let hy = 38;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(250, 250, 250);
    doc.text(data.header.fullName || "Your Name", textStartX, hy);
    hy += 16;

    if (data.header.title) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(203, 213, 225);
      doc.text(data.header.title, textStartX, hy);
      hy += 16;
    }

    if (contactItems.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.3);
      let cx = textStartX;
      for (let i = 0; i < contactItems.length; i++) {
        const item = contactItems[i];
        const sep = i < contactItems.length - 1 ? "   ·   " : "";
        const itemW = doc.getTextWidth(item.value);
        const sepW = doc.getTextWidth(sep);
        if (cx + itemW > pageW - marginX) {
          cx = textStartX;
          hy += 11.5;
        }
        if (item.url) {
          doc.setTextColor(147, 197, 253);
          doc.textWithLink(item.value, cx, hy, { url: item.url });
        } else {
          doc.setTextColor(203, 213, 225);
          doc.text(item.value, cx, hy);
        }
        cx += itemW;
        if (sep) {
          doc.setTextColor(100, 116, 139);
          doc.text(sep, cx, hy);
          cx += sepW;
        }
      }
    }

    y = bannerH + 26;
  } else {
    // Classic ATS
    let textW = contentW;
    if (hasPhoto && data.header.photoDataUrl) {
      const png = await createClippedPhotoPng(data.header.photoDataUrl, "rounded");
      if (png) {
        const imgSize = 62;
        doc.addImage(png, "PNG", pageW - marginX - imgSize, y - 6, imgSize, imgSize);
        textW = contentW - imgSize - 16;
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
    doc.text(data.header.fullName || "Your Name", marginX, y + 10);
    y += 26;

    if (data.header.title) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
      doc.text(data.header.title, marginX, y);
      y += 15;
    }

    if (contactItems.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      let cx = marginX;
      for (let i = 0; i < contactItems.length; i++) {
        const item = contactItems[i];
        const sep = i < contactItems.length - 1 ? "  |  " : "";
        const itemW = doc.getTextWidth(item.value);
        const sepW = doc.getTextWidth(sep);
        if (cx + itemW > marginX + textW) {
          cx = marginX;
          y += 11.5;
        }
        doc.setTextColor(bodyInk[0], bodyInk[1], bodyInk[2]);
        if (item.url) {
          doc.textWithLink(item.value, cx, y, { url: item.url });
        } else {
          doc.text(item.value, cx, y);
        }
        cx += itemW;
        if (sep) {
          doc.text(sep, cx, y);
          cx += sepW;
        }
      }
      y += 18;
    }
    y = Math.max(y, hasPhoto ? 108 : y);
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

  if (data.summary.trim()) {
    drawSectionHeading("Summary");
    writeWrapped(data.summary, marginX, contentW, 9.4, "normal", bodyInk, 1.44);
    y += 6;
  }

  if (data.experience.length > 0) {
    drawSectionHeading("Experience");
    for (const exp of data.experience) {
      ensureSpace(34);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.3);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      doc.text([exp.role, exp.company].filter(Boolean).join(" — ") || "Role", marginX, y);

      const dateStr = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
      if (dateStr) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        const dw = doc.getTextWidth(dateStr);
        doc.text(dateStr, pageW - marginX - dw, y);
      }
      y += 13;

      if (exp.location) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.5);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        doc.text(exp.location, marginX, y);
        y += 12;
      }

      for (const b of exp.bullets || []) {
        if (!b.trim()) continue;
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
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      const titleText = proj.name || "Project";
      doc.text(titleText, marginX, y);

      if (proj.link.trim()) {
        const linkLabel = "View Project";
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(ar, ag, ab);
        const lw = doc.getTextWidth(linkLabel);
        doc.textWithLink(linkLabel, pageW - marginX - lw, y, { url: normalizeUrl(proj.link) });
      }
      y += 12.5;

      if (proj.techStack) {
        writeWrapped(proj.techStack, marginX, contentW, 8.5, "italic", mutedInk, 1.32);
      }

      if (proj.description) {
        writeWrapped(proj.description, marginX, contentW, 9.2, "normal", bodyInk, 1.38);
      }
      y += 6;
    }
  }

  if (data.skills.length > 0) {
    drawSectionHeading("Technical Skills");
    for (const sk of data.skills) {
      if (!sk.category && !sk.items) continue;
      ensureSpace(16);
      const label = sk.category ? `${sk.category}: ` : "";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.2);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      const lw = doc.getTextWidth(label);
      if (label) doc.text(label, marginX, y);
      writeWrapped(sk.items || "", marginX + lw, contentW - lw, 9.2, "normal", bodyInk, 1.36);
      y += 2;
    }
    y += 5;
  }

  if (data.education.length > 0) {
    drawSectionHeading("Education");
    for (const ed of data.education) {
      ensureSpace(26);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.8);
      doc.setTextColor(darkInk[0], darkInk[1], darkInk[2]);
      doc.text([ed.degree, ed.institution].filter(Boolean).join(" — "), marginX, y);

      if (ed.date) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
        const dw = doc.getTextWidth(ed.date);
        doc.text(ed.date, pageW - marginX - dw, y);
      }
      y += 13;
      if (ed.details) {
        writeWrapped(ed.details, marginX, contentW, 9, "normal", mutedInk, 1.36);
      }
      y += 5;
    }
  }

  if (data.achievements.length > 0) {
    drawSectionHeading("Achievements & Certifications");
    for (const ach of data.achievements) {
      ensureSpace(18);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.3);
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
