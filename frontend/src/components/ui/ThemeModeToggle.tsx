"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { applyColorMode, ColorMode, getStoredColorMode } from "@/lib/theme";

interface ThemeModeToggleProps {
  compact?: boolean;
}

export function ThemeModeToggle({ compact = false }: ThemeModeToggleProps) {
  const [mode, setMode] = useState<ColorMode>("dark");

  useEffect(() => {
    setMode(getStoredColorMode());
    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<ColorMode>).detail;
      if (detail === "light" || detail === "dark") {
        setMode(detail);
      } else {
        setMode(getStoredColorMode());
      }
    };
    window.addEventListener("pth-color-mode-changed", onChanged);
    return () => window.removeEventListener("pth-color-mode-changed", onChanged);
  }, []);

  const toggle = () => {
    const next: ColorMode = mode === "dark" ? "light" : "dark";
    setMode(next);
    applyColorMode(next, true);
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition hover:border-white/20 hover:text-primary"
      >
        {mode === "dark" ? (
          <Sun className="h-3.5 w-3.5 text-amber-400" />
        ) : (
          <Moon className="h-3.5 w-3.5 text-accent" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-muted transition hover:border-white/20 hover:text-primary"
    >
      {mode === "dark" ? (
        <>
          <Sun className="h-3.5 w-3.5 text-amber-400" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-accent" />
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
