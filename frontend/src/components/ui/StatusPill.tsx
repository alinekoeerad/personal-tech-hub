"use client";

type PillVariant = "healthy" | "warning" | "critical" | "info" | "neutral";

interface StatusPillProps {
  label: string;
  variant?: PillVariant;
  pulse?: boolean;
}

const variantStyles: Record<PillVariant, string> = {
  healthy: "border-healthy/30 bg-healthy/10 text-healthy",
  warning: "border-warning/30 bg-warning/10 text-warning",
  critical: "border-critical/30 bg-critical/10 text-critical",
  info: "border-info/30 bg-info/10 text-info",
  neutral: "border-white/10 bg-white/[0.04] text-muted",
};

const dotColors: Record<PillVariant, string> = {
  healthy: "bg-healthy",
  warning: "bg-warning",
  critical: "bg-critical",
  info: "bg-info",
  neutral: "bg-muted",
};

export function StatusPill({ label, variant = "neutral", pulse = false }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${variantStyles[variant]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${dotColors[variant]} ${pulse ? "animate-pulse" : ""}`}
      />
      <span>{label}</span>
    </span>
  );
}

export function stateToVariant(state: string, maintenance?: boolean): PillVariant {
  if (maintenance) return "warning";
  switch (state.toLowerCase()) {
    case "running":
    case "healthy":
    case "active":
    case "completed":
      return "healthy";
    case "public":
    case "recruiter":
      return "info";
    case "exited":
    case "stopped":
    case "failed":
    case "revoked":
      return "critical";
    default:
      return "neutral";
  }
}
