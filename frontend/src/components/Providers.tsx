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

function setDocumentFavicon(href: string) {
  if (typeof document === "undefined") return;
  const existing = document.querySelectorAll('link[rel*="icon"]');
  existing.forEach((el) => el.parentNode?.removeChild(el));

  const rels = ["icon", "shortcut icon", "apple-touch-icon"];
  for (const rel of rels) {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    document.head.appendChild(link);
  }
}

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

    const syncFavicon = (bust = false) => {
      const candidate = bust
        ? `/api/v1/public/logo?v=${Date.now()}`
        : "/api/v1/public/logo";
      const probe = new window.Image();
      probe.onload = () => setDocumentFavicon(candidate);
      probe.onerror = () => setDocumentFavicon("/logo.png");
      probe.src = candidate;
    };

    const onLogoUpdated = () => {
      syncFavicon(true);
    };

    loadTheme();
    syncFavicon();
    window.addEventListener("pth-theme-updated", loadTheme);
    window.addEventListener("pth-logo-updated", onLogoUpdated);
    return () => {
      window.removeEventListener("pth-theme-updated", loadTheme);
      window.removeEventListener("pth-logo-updated", onLogoUpdated);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}
