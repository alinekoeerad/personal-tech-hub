"use client";

import { useEffect, useState } from "react";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "h-8 w-8" }: BrandLogoProps) {
  const [src, setSrc] = useState("/logo.webp");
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
      if (active) setSrc("/logo.webp");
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

  return (
    <img
      src={src}
      alt="Personal Tech Hub Logo"
      className={`${className} rounded-lg bg-white p-0.5 object-contain ring-1 ring-black/10`}
    />
  );
}
