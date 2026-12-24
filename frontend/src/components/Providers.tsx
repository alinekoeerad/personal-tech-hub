"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { getLogoUrl } from "@/components/ui/BrandLogo";
import {
  applyColorMode,
  applyThemeColors,
  getStoredColorMode,
  readCachedThemeColors,
} from "@/lib/theme";

export interface SiteMeta {
  fullName?: string;
  headline?: string;
  hasResume?: boolean;
  socialLinks?: Record<string, string>;
}

interface BrandContextValue extends SiteMeta {
  hasLogo: boolean;
}

const BrandContext = createContext<BrandContextValue>({ hasLogo: false });

export function useBrandContext() {
  return useContext(BrandContext);
}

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

interface ProvidersProps {
  children: React.ReactNode;
  initialThemeColors?: Record<string, string>;
  initialHasLogo?: boolean;
  initialSiteMeta?: SiteMeta;
}

export function Providers({
  children,
  initialThemeColors,
  initialHasLogo = false,
  initialSiteMeta,
}: ProvidersProps) {
  const [hasLogo, setHasLogo] = useState(initialHasLogo);

  useEffect(() => {
    const mode = getStoredColorMode();
    const hasInitialTheme =
      initialThemeColors && Object.keys(initialThemeColors).length > 0;

    if (hasInitialTheme) {
      applyThemeColors(initialThemeColors, true, mode);
    } else {
      const cached = readCachedThemeColors();
      if (cached) applyThemeColors(cached, false, mode);
    }
    applyColorMode(mode, false);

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
      probe.onload = () => {
        setHasLogo(true);
        setDocumentFavicon(candidate);
      };
      probe.onerror = () => {
        setHasLogo(false);
        setDocumentFavicon("/logo.png");
      };
      probe.src = candidate;
    };

    const onLogoUpdated = () => {
      syncFavicon(true);
    };

    if (!hasInitialTheme) {
      loadTheme();
    }
    syncFavicon(false);

    window.addEventListener("pth-theme-updated", loadTheme);
    window.addEventListener("pth-logo-updated", onLogoUpdated);
    return () => {
      window.removeEventListener("pth-theme-updated", loadTheme);
      window.removeEventListener("pth-logo-updated", onLogoUpdated);
    };
  }, [initialThemeColors]);

  const brandValue = useMemo<BrandContextValue>(
    () => ({
      hasLogo,
      fullName: initialSiteMeta?.fullName,
      headline: initialSiteMeta?.headline,
      hasResume: initialSiteMeta?.hasResume,
      socialLinks: initialSiteMeta?.socialLinks,
    }),
    [
      hasLogo,
      initialSiteMeta?.fullName,
      initialSiteMeta?.headline,
      initialSiteMeta?.hasResume,
      initialSiteMeta?.socialLinks,
    ]
  );

  return (
    <BrandContext.Provider value={brandValue}>
      <MotionConfig reducedMotion="user">
        <ToastProvider>{children}</ToastProvider>
      </MotionConfig>
    </BrandContext.Provider>
  );
}
