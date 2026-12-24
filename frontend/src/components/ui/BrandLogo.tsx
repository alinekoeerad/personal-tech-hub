"use client";

import { useEffect, useState } from "react";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "h-8 w-8" }: BrandLogoProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    const candidate =
      version > 0 ? `/api/v1/public/logo?v=${version}` : "/api/v1/public/logo";

    const probe = new window.Image();
    probe.onload = () => {
      if (active) setSrc(candidate);
    };
    probe.onerror = () => {
      if (active) setSrc(null);
    };
    probe.src = candidate;

    return () => {
      active = false;
    };
  }, [version]);

  useEffect(() => {
    const onLogoUpdated = () => {
      setVersion((v) => v + 1);
    };
    window.addEventListener("pth-logo-updated", onLogoUpdated);
    return () => window.removeEventListener("pth-logo-updated", onLogoUpdated);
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
