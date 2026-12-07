"use client";

import { useId } from "react";

interface SparklineProps {
  data: number[];
  value?: number;
  height?: number;
  color?: string;
}

export function Sparkline({ data, value, height = 34, color }: SparklineProps) {
  const gradId = useId();
  const points = data.length >= 2 ? data : [value ?? 0, value ?? 0];
  const latest = points[points.length - 1] ?? 0;

  const strokeColor =
    color ??
    (latest >= 85
      ? "#EF4444"
      : latest >= 70
      ? "#F59E0B"
      : "#22C55E");

  const width = 140;
  const padY = 4;
  const usableH = height - padY * 2;
  const maxVal = Math.max(100, ...points);
  const minVal = 0;
  const range = maxVal - minVal || 1;

  const coords = points.map((v, i) => {
    const x = (i / Math.max(1, points.length - 1)) * width;
    const y = padY + usableH - ((Math.max(0, v) - minVal) / range) * usableH;
    return { x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coords.length > 0 && (
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r="2.5"
          fill={strokeColor}
        />
      )}
    </svg>
  );
}
