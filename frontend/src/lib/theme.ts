export interface ThemeColors {
  accent: string;
  info: string;
  canvas: string;
  surface: string;
  border: string;
}

export const DEFAULT_THEME_COLORS: ThemeColors = {
  accent: "#EF4444",
  info: "#F87171",
  canvas: "#09090B",
  surface: "#111114",
  border: "#27272A",
};

export const THEME_PRESETS: { name: string; colors: ThemeColors }[] = [
  {
    name: "Raphael Crimson",
    colors: DEFAULT_THEME_COLORS,
  },
  {
    name: "Electric Blue",
    colors: {
      accent: "#3B82F6",
      info: "#38BDF8",
      canvas: "#09090B",
      surface: "#111114",
      border: "#27272A",
    },
  },
  {
    name: "Emerald Cyber",
    colors: {
      accent: "#10B981",
      info: "#34D399",
      canvas: "#070B09",
      surface: "#0F1512",
      border: "#1F2E26",
    },
  },
  {
    name: "Amber Gold",
    colors: {
      accent: "#F59E0B",
      info: "#FBBF24",
      canvas: "#0B0A08",
      surface: "#14120E",
      border: "#2C271E",
    },
  },
  {
    name: "Violet Neon",
    colors: {
      accent: "#8B5CF6",
      info: "#A78BFA",
      canvas: "#09080E",
      surface: "#12101A",
      border: "#272338",
    },
  },
];

const STORAGE_KEY = "pth_theme_colors";

export function hexToRgbTriplet(hex: string): string | null {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `${r} ${g} ${b}`;
}

export function mergeThemeColors(
  partial?: Partial<ThemeColors> | Record<string, string> | null
): ThemeColors {
  return {
    accent: partial?.accent || DEFAULT_THEME_COLORS.accent,
    info: partial?.info || DEFAULT_THEME_COLORS.info,
    canvas: partial?.canvas || DEFAULT_THEME_COLORS.canvas,
    surface: partial?.surface || DEFAULT_THEME_COLORS.surface,
    border: partial?.border || DEFAULT_THEME_COLORS.border,
  };
}

export function applyThemeColors(
  partial?: Partial<ThemeColors> | Record<string, string> | null,
  persistLocal = true
) {
  if (typeof document === "undefined") return;
  const merged = mergeThemeColors(partial);
  const root = document.documentElement;

  const mappings: [keyof ThemeColors, string, string][] = [
    ["accent", "--accent", "--accent-rgb"],
    ["info", "--status-info", "--status-info-rgb"],
    ["canvas", "--bg-canvas", "--bg-canvas-rgb"],
    ["surface", "--bg-surface", "--bg-surface-rgb"],
    ["border", "--border", "--border-rgb"],
  ];

  for (const [key, hexVar, rgbVar] of mappings) {
    const hex = merged[key];
    const triplet = hexToRgbTriplet(hex);
    if (triplet) {
      root.style.setProperty(hexVar, hex);
      root.style.setProperty(rgbVar, triplet);
    }
  }

  if (persistLocal) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function readCachedThemeColors(): ThemeColors | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return mergeThemeColors(JSON.parse(raw));
  } catch {
    return null;
  }
}
