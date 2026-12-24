"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/components/ui/ToastProvider";
import {
  applyColorMode,
  applyThemeColors,
  getStoredColorMode,
  readCachedThemeColors,
} from "@/lib/theme";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const mode = getStoredColorMode();
    applyColorMode(mode, false);

    const cached = readCachedThemeColors();
    if (cached) applyThemeColors(cached, false, mode);

    const loadTheme = () => {
      fetch("/api/v1/public/theme")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.theme_colors) {
            applyThemeColors(data.theme_colors, true);
          }
        })
        .catch(() => {});
    };

    loadTheme();
    window.addEventListener("pth-theme-updated", loadTheme);
    return () => window.removeEventListener("pth-theme-updated", loadTheme);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}
