"use client";

import { useId } from "react";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "h-8 w-8" }: BrandLogoProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const glowId = `pth-glow-${uid}`;
  const accentId = `pth-accent-${uid}`;
  const borderId = `pth-border-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="22%" r="72%">
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#111114" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={accentId}
          x1="16"
          y1="38"
          x2="48"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient
          id={borderId}
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill="#111114" />
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${glowId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke={`url(#${borderId})`}
        strokeWidth="1.5"
      />

      <path
        d="M19 46L32 17L45 46"
        stroke="#FAFAFA"
        strokeWidth="4.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M23.5 38H40.5"
        stroke={`url(#${accentId})`}
        strokeWidth="3.75"
        strokeLinecap="round"
      />
      <circle cx="32" cy="17" r="3.5" fill="#38BDF8" />
      <circle cx="23.5" cy="38" r="2.25" fill="#3B82F6" />
      <circle cx="40.5" cy="38" r="2.25" fill="#38BDF8" />
    </svg>
  );
}
