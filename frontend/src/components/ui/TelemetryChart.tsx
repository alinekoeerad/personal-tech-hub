"use client";

import { useId, useMemo, useState } from "react";

export interface TelemetryPoint {
  ts: number; // Unix seconds
  cpu: number;
  ram: number;
  disk: number;
}

interface TelemetryChartProps {
  points: TelemetryPoint[];
  height?: number;
}

type SeriesKey = "cpu" | "ram" | "disk";

const seriesMeta: { key: SeriesKey; label: string; color: string }[] = [
  { key: "cpu", label: "CPU", color: "#3B82F6" },
  { key: "ram", label: "Memory", color: "#22C55E" },
  { key: "disk", label: "Disk", color: "#F59E0B" },
];

function formatTime(tsSec: number): string {
  return new Date(tsSec * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function TelemetryChart({ points, height = 250 }: TelemetryChartProps) {
  const baseId = useId();
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    cpu: true,
    ram: true,
    disk: true,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const safePoints = useMemo(() => {
    if (points.length >= 2) return points;
    if (points.length === 1) return [points[0], { ...points[0], ts: points[0].ts + 3 }];
    return [];
  }, [points]);

  function getX(idx: number): number {
    if (safePoints.length <= 1) return padLeft;
    return padLeft + (idx / (safePoints.length - 1)) * plotW;
  }

  function getY(val: number): number {
    const clamped = Math.max(0, Math.min(100, val));
    return padTop + plotH - (clamped / 100) * plotH;
  }

  function buildPath(key: SeriesKey): string {
    return safePoints
      .map((p, i) => `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(p[key]).toFixed(1)}`)
      .join(" ");
  }

  function buildArea(key: SeriesKey): string {
    if (safePoints.length === 0) return "";
    const line = buildPath(key);
    const lastX = getX(safePoints.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    const bottomY = (padTop + plotH).toFixed(1);
    return `${line} L${lastX},${bottomY} L${firstX},${bottomY} Z`;
  }

  const activePoint =
    hoverIdx !== null && safePoints[hoverIdx] ? safePoints[hoverIdx] : null;
  const activeX = hoverIdx !== null ? getX(hoverIdx) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {seriesMeta.map((s) => {
            const on = visible[s.key];
            const latest =
              safePoints.length > 0 ? safePoints[safePoints.length - 1][s.key] : undefined;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setVisible((prev) => ({ ...prev, [s.key]: !prev[s.key] }))}
                className={`btn-press inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  on
                    ? "border-white/15 bg-white/[0.06] text-primary"
                    : "border-white/[0.06] bg-transparent text-muted opacity-55 hover:opacity-80"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.label}</span>
                {latest !== undefined && (
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {latest.toFixed(1)}%
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activePoint && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-canvas/90 px-3 py-1 font-mono text-[11px] tabular-nums">
            <span className="text-muted">{formatTime(activePoint.ts)}</span>
            {visible.cpu && <span className="text-accent">CPU {activePoint.cpu.toFixed(1)}%</span>}
            {visible.ram && <span className="text-healthy">RAM {activePoint.ram.toFixed(1)}%</span>}
            {visible.disk && (
              <span className="text-warning">Disk {activePoint.disk.toFixed(1)}%</span>
            )}
          </div>
        )}
      </div>

      {safePoints.length === 0 ? (
        <div
          className="flex items-center justify-center rounded-xl border border-white/[0.06] bg-canvas/50 text-xs text-muted"
          style={{ height }}
        >
          Collecting Prometheus telemetry samples...
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full select-none overflow-visible"
            style={{ height }}
            onMouseLeave={() => setHoverIdx(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * width;
              const norm = Math.max(0, Math.min(1, (relX - padLeft) / plotW));
              const idx = Math.round(norm * (safePoints.length - 1));
              setHoverIdx(idx);
            }}
          >
            <defs>
              {seriesMeta.map((s) => (
                <linearGradient
                  key={s.key}
                  id={`${baseId}-${s.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.0" />
                </linearGradient>
              ))}
            </defs>

            {[0, 25, 50, 75, 100].map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray={tick === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-muted font-mono text-[10px]"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {seriesMeta.map((s) =>
              visible[s.key] ? (
                <g key={s.key}>
                  <path d={buildArea(s.key)} fill={`url(#${baseId}-${s.key})`} />
                  <path
                    d={buildPath(s.key)}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ) : null
            )}

            {activePoint && (
              <g>
                <line
                  x1={activeX}
                  x2={activeX}
                  y1={padTop}
                  y2={padTop + plotH}
                  stroke="var(--text-muted)"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
                {seriesMeta.map((s) =>
                  visible[s.key] ? (
                    <circle
                      key={s.key}
                      cx={activeX}
                      cy={getY(activePoint[s.key])}
                      r="4"
                      fill={s.color}
                      stroke="var(--bg-canvas)"
                      strokeWidth="1.5"
                    />
                  ) : null
                )}
              </g>
            )}

            {[0, Math.floor((safePoints.length - 1) / 2), safePoints.length - 1]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .map((idx) => (
                <text
                  key={idx}
                  x={getX(idx)}
                  y={height - 6}
                  textAnchor={
                    idx === 0 ? "start" : idx === safePoints.length - 1 ? "end" : "middle"
                  }
                  className="fill-muted font-mono text-[10px]"
                >
                  {formatTime(safePoints[idx].ts)}
                </text>
              ))}
          </svg>
        </div>
      )}
    </div>
  );
}
