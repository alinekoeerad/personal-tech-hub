"use client";

import { useEffect, useState } from "react";
import { useBrandContext } from "@/components/Providers";

const LOGO_VERSION_KEY = "pth_logo_v";

export function getLogoUrl(bust = false): string {
  if (typeof window === "undefined") return "/api/v1/public/logo";
  try {
    if (bust) {
      const next = String(Date.now());
      localStorage.setItem(LOGO_VERSION_KEY, next);
      return `/api/v1/public/logo?v=${next}`;
    }
    const v = localStorage.getItem(LOGO_VERSION_KEY);
    return v ? `/api/v1/public/logo?v=${v}` : "/api/v1/public/logo";
  } catch {
    return bust ? `/api/v1/public/logo?v=${Date.now()}` : "/api/v1/public/logo";
  }
}

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "h-8 w-8" }: BrandLogoProps) {
  const { hasLogo } = useBrandContext();
  const [src, setSrc] = useState<string | null>(
    hasLogo ? "/api/v1/public/logo" : null
  );

  useEffect(() => {
    let active = true;

    const load = (bust = false) => {
      const candidate = getLogoUrl(bust);
      const probe = new window.Image();
      probe.onload = () => {
        if (active) setSrc(candidate);
      };
      probe.onerror = () => {
        if (active) setSrc(null);
      };
      probe.src = candidate;
    };

    load(false);
    const onLogoUpdated = () => load(true);
    window.addEventListener("pth-logo-updated", onLogoUpdated);
    return () => {
      active = false;
      window.removeEventListener("pth-logo-updated", onLogoUpdated);
    };
  }, []);

  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`${className} inline-block rounded-lg border border-border/60 bg-surface/60`}
      />
    );
  }

  return (
    <img
      src={src}
      alt="Personal Tech Hub Logo"
      className={`${className} rounded-lg object-contain`}
    />
  );
}
