"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { getLogoUrl } from "@/components/ui/BrandLogo";
import {
  applyColorMode,
  applyThemeColors,
  getStoredColorMode,
  readCachedThemeColors,
} from "@/lib/theme";

function setDocumentFavicon(href: string) {
  if (typeof document === "undefined") return;
  const targets: { id: string; rel: string }[] = [
    { id: "pth-favicon", rel: "icon" },
    { id: "pth-apple-icon", rel: "apple-touch-icon" },
  ];
  for (const t of targets) {
    let link = document.getElementById(t.id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = t.id;
      link.rel = t.rel;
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

    const syncFavicon = (bust = false) => {
      const candidate = getLogoUrl(bust);
      const probe = new window.Image();
      probe.onload = () => setDocumentFavicon(candidate);
      probe.onerror = () => setDocumentFavicon("/logo.png");
      probe.src = candidate;
    };

    const onLogoUpdated = () => {
      syncFavicon(true);
    };

    loadTheme();
    syncFavicon(false);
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
