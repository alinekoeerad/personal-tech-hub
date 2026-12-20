interface SectionBadgeProps {
  turtle: "raphael" | "donatello" | "leonardo" | "michelangelo";
  alt: string;
  size?: "sm" | "md" | "lg";
}

const TURTLE_STYLES: Record<SectionBadgeProps["turtle"], string> = {
  raphael: "border-red-500/30 shadow-[0_0_16px_rgba(239,68,68,0.16)]",
  donatello: "border-purple-500/30 shadow-[0_0_16px_rgba(168,85,247,0.16)]",
  leonardo: "border-blue-500/30 shadow-[0_0_16px_rgba(59,130,246,0.16)]",
  michelangelo: "border-orange-500/30 shadow-[0_0_16px_rgba(249,115,22,0.16)]",
};

const SIZE_CLASSES: Record<NonNullable<SectionBadgeProps["size"]>, string> = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-12 w-12 rounded-xl",
};

export function SectionBadge({ turtle, alt, size = "md" }: SectionBadgeProps) {
  return (
    <div
      className={`shrink-0 overflow-hidden border bg-[#0A0A0C] ${SIZE_CLASSES[size]} ${TURTLE_STYLES[turtle]}`}
    >
      <img
        src={`/badges/${turtle}.webp`}
        alt={alt}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </div>
  );
}
