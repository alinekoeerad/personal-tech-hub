export type ColorMode = "dark" | "light";

export interface ThemeColors {
  accent: string;
  info: string;
  canvas: string;
  surface: string;
  border: string;
}

export const DEFAULT_THEME_COLORS: ThemeColors = {
  accent: "#3B82F6",
  info: "#38BDF8",
  canvas: "#0B0F17",
  surface: "#111827",
  border: "#1F2937",
};

export const THEME_PRESETS: { name: string; colors: ThemeColors }[] = [
  {
    name: "Midnight Slate",
    colors: DEFAULT_THEME_COLORS,
  },
  {
    name: "Raphael Crimson",
    colors: {
      accent: "#EF4444",
      info: "#F87171",
      canvas: "#09090B",
      surface: "#111114",
      border: "#27272A",
    },
  },
  {
    name: "Obsidian Emerald",
    colors: {
      accent: "#10B981",
      info: "#34D399",
      canvas: "#070B09",
      surface: "#0F1512",
      border: "#1F2E26",
    },
  },
  {
    name: "Warm Graphite",
    colors: {
      accent: "#F59E0B",
      info: "#FBBF24",
      canvas: "#0C0B09",
      surface: "#161410",
      border: "#2C271E",
    },
  },
  {
    name: "Deep Indigo",
    colors: {
      accent: "#8B5CF6",
      info: "#A78BFA",
      canvas: "#09080E",
      surface: "#12101A",
      border: "#272338",
    },
  },
  {
    name: "Nordic Cyan",
    colors: {
      accent: "#06B6D4",
      info: "#22D3EE",
      canvas: "#070C10",
      surface: "#0E161C",
      border: "#1E2D38",
    },
  },
];

const STORAGE_KEY = "pth_theme_colors";
export const COLOR_MODE_STORAGE_KEY = "pth_color_mode";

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

export function getStoredColorMode(): ColorMode {
  if (typeof window === "undefined") return "dark";
  try {
    const raw = localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    return raw === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyThemeColors(
  partial?: Partial<ThemeColors> | Record<string, string> | null,
  persistLocal = true,
  modeOverride?: ColorMode
) {
  if (typeof document === "undefined") return;
  const merged = mergeThemeColors(partial);
  const root = document.documentElement;
  const activeMode: ColorMode =
    modeOverride ?? (root.classList.contains("light") ? "light" : getStoredColorMode());

  const brandMappings: [keyof ThemeColors, string, string][] = [
    ["accent", "--accent", "--accent-rgb"],
    ["info", "--status-info", "--status-info-rgb"],
  ];

  for (const [key, hexVar, rgbVar] of brandMappings) {
    const hex = merged[key];
    const triplet = hexToRgbTriplet(hex);
    if (triplet) {
      root.style.setProperty(hexVar, hex);
      root.style.setProperty(rgbVar, triplet);
    }
  }

  const darkSurfaceMappings: [keyof ThemeColors, string, string][] = [
    ["canvas", "--bg-canvas", "--bg-canvas-rgb"],
    ["surface", "--bg-surface", "--bg-surface-rgb"],
    ["border", "--border", "--border-rgb"],
  ];

  if (activeMode === "dark") {
    for (const [key, hexVar, rgbVar] of darkSurfaceMappings) {
      const hex = merged[key];
      const triplet = hexToRgbTriplet(hex);
      if (triplet) {
        root.style.setProperty(hexVar, hex);
        root.style.setProperty(rgbVar, triplet);
      }
    }
  } else {
    for (const [, hexVar, rgbVar] of darkSurfaceMappings) {
      root.style.removeProperty(hexVar);
      root.style.removeProperty(rgbVar);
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

export function applyColorMode(mode: ColorMode, persistLocal = true) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (mode === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
  } else {
    root.classList.remove("light");
    root.classList.add("dark");
  }
  root.style.colorScheme = mode;

  if (persistLocal) {
    try {
      localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage quota errors
    }
  }

  const cached = readCachedThemeColors();
  applyThemeColors(cached || DEFAULT_THEME_COLORS, false, mode);
  window.dispatchEvent(new CustomEvent("pth-color-mode-changed", { detail: mode }));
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
