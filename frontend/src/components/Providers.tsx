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
  const rels = ["icon", "shortcut icon", "apple-touch-icon"];
  for (const rel of rels) {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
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

    let logoVersion = 0;
    const syncFavicon = () => {
      const candidate =
        logoVersion > 0 ? `/api/v1/public/logo?v=${logoVersion}` : "/api/v1/public/logo";
      const probe = new window.Image();
      probe.onload = () => setDocumentFavicon(candidate);
      probe.onerror = () => setDocumentFavicon("/logo.png");
      probe.src = candidate;
    };

    const onLogoUpdated = () => {
      logoVersion += 1;
      syncFavicon();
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
