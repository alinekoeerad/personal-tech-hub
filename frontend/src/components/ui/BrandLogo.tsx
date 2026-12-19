"use client";

import { useEffect, useState } from "react";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "h-8 w-8" }: BrandLogoProps) {
  const [version, setVersion] = useState(0);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    const onLogoUpdated = () => {
      setUseFallback(false);
      setVersion((v) => v + 1);
    };
    window.addEventListener("pth-logo-updated", onLogoUpdated);
    return () => window.removeEventListener("pth-logo-updated", onLogoUpdated);
  }, []);

  const src = useFallback
    ? "/logo.png"
    : version > 0
      ? `/api/v1/public/logo?v=${version}`
      : "/api/v1/public/logo";

  return (
    <img
      src={src}
      alt="Personal Tech Hub Logo"
      onError={() => {
        if (!useFallback) setUseFallback(true);
      }}
      className={`${className} object-contain`}
    />
  );
}
