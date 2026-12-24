import { cache } from "react";
import { hexToRgbTriplet, mergeThemeColors } from "@/lib/theme";

export interface ServerPortfolioProfile {
  full_name: string;
  headline: string;
  hero_title?: string;
  bio_markdown: string;
  bio_direction?: "ltr" | "rtl";
  has_avatar?: boolean;
  has_logo?: boolean;
  has_resume: boolean;
  social_links: Record<string, string>;
  theme_colors?: Record<string, string>;
}

export interface ServerPortfolioEntry {
  id: string;
  entry_type: "experience" | "education" | "skill" | "achievement";
  title: string;
  subtitle: string;
  description: string;
  text_direction?: "ltr" | "rtl";
  sort_order?: number;
  has_image?: boolean;
  image_caption?: string;
}

export interface ServerPublicProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  tech_stack: string[];
  github_url: string;
  live_url?: string;
  live_url_label?: string;
  allow_access_request?: boolean;
  access_request_label?: string;
  is_featured?: boolean;
  text_direction?: "ltr" | "rtl";
  media: { id: string; media_type: "image" | "video"; caption: string }[];
}

export interface ServerGaragePost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  language: "en" | "fa";
  tags: string[];
  has_cover: boolean;
  is_pinned: boolean;
  view_count: number;
  published_at?: string;
  created_at: string;
}

export interface ServerPortfolioPayload {
  profile: ServerPortfolioProfile;
  entries: ServerPortfolioEntry[];
  projects: ServerPublicProject[];
  garage_posts: ServerGaragePost[];
}

function getInternalApiBase(): string {
  const raw =
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8081";
  return raw.replace(/\/$/, "");
}

export const fetchServerPortfolio = cache(
  async (): Promise<ServerPortfolioPayload | null> => {
    try {
      const res = await fetch(`${getInternalApiBase()}/api/v1/public/portfolio`, {
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) return null;
      return (await res.json()) as ServerPortfolioPayload;
    } catch {
      return null;
    }
  }
);

export function buildSsrThemeCss(
  rawTheme?: Record<string, string> | null
): string {
  if (!rawTheme || Object.keys(rawTheme).length === 0) return "";
  const merged = mergeThemeColors(rawTheme);

  const pairs: [string, string, string][] = [
    [merged.accent, "--accent", "--accent-rgb"],
    [merged.info, "--status-info", "--status-info-rgb"],
    [merged.canvas, "--bg-canvas", "--bg-canvas-rgb"],
    [merged.surface, "--bg-surface", "--bg-surface-rgb"],
    [merged.border, "--border", "--border-rgb"],
  ];

  const darkDecls: string[] = [];
  const lightDecls: string[] = [];

  pairs.forEach(([hex, hexVar, rgbVar], idx) => {
    const triplet = hexToRgbTriplet(hex);
    if (!triplet) return;
    darkDecls.push(`${hexVar}:${hex};${rgbVar}:${triplet};`);
    if (idx < 2) {
      lightDecls.push(`${hexVar}:${hex};${rgbVar}:${triplet};`);
    }
  });

  if (darkDecls.length === 0) return "";
  return `:root{${darkDecls.join("")}}html.light{${lightDecls.join("")}}`;
}
