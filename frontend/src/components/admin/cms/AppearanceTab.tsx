"use client";

import { FormEvent, useState } from "react";
import { Image as ImageIcon, Moon, Palette, RotateCcw, Save, Sun, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import {
  applyThemeColors,
  DEFAULT_THEME_COLORS,
  mergeThemeColors,
  THEME_PRESETS,
  ThemeColors,
} from "@/lib/theme";
import { Dropzone } from "@/components/ui/Dropzone";
import { useToast } from "@/components/ui/ToastProvider";

interface AppearanceTabProps {
  hasLogo: boolean;
  setHasLogo: (v: boolean) => void;
  themeColors: ThemeColors;
  setThemeColors: (v: ThemeColors) => void;
}

export function AppearanceTab({
  hasLogo,
  setHasLogo,
  themeColors,
  setThemeColors,
}: AppearanceTabProps) {
  const toast = useToast();
  const [logoBust, setLogoBust] = useState(() => Date.now());
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [previewMode, setPreviewMode] = useState<"dark" | "light">("dark");

  async function uploadLogo(e: FormEvent) {
    e.preventDefault();
    if (!logoFile || uploadingLogo) return;
    setUploadingLogo(true);
    try {
      const form = new FormData();
      form.append("file", logoFile);
      const res = await fetch("/api/v1/admin/content/logo", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) {
        toast.error("Brand logo upload failed");
        return;
      }
      setLogoFile(null);
      setHasLogo(true);
      const now = Date.now();
      setLogoBust(now);
      try {
        localStorage.setItem("pth_logo_v", String(now));
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event("pth-logo-updated"));
      toast.success("Brand logo updated.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function deleteLogo() {
    try {
      await apiFetch("/api/v1/admin/content/logo", { method: "DELETE" });
      setHasLogo(false);
      const now = Date.now();
      setLogoBust(now);
      try {
        localStorage.setItem("pth_logo_v", String(now));
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event("pth-logo-updated"));
      toast.info("Reverted to default blank brand logo.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to reset brand logo");
    }
  }

  async function saveTheme(colorsToSave: ThemeColors, isReset = false) {
    setSavingTheme(true);
    try {
      const res = await apiFetch<{ theme_colors: Record<string, string> }>(
        "/api/v1/admin/content/theme",
        {
          method: "PUT",
          body: JSON.stringify({ theme_colors: isReset ? {} : colorsToSave }),
        }
      );
      const merged = mergeThemeColors(res.theme_colors);
      setThemeColors(merged);
      applyThemeColors(merged, true);
      window.dispatchEvent(new Event("pth-theme-updated"));
      toast.success(isReset ? "Reset to default theme." : "Theme palette saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save theme colors");
    } finally {
      setSavingTheme(false);
    }
  }

  function updateThemeField(key: keyof ThemeColors, value: string) {
    const next = { ...themeColors, [key]: value };
    setThemeColors(next);
    applyThemeColors(next, false);
  }

  const previewBg = previewMode === "dark" ? themeColors.canvas : "#E8E6E1";
  const previewSurface = previewMode === "dark" ? themeColors.surface : "#F3F1EC";
  const previewBorder = previewMode === "dark" ? themeColors.border : "#CCC8BE";
  const previewText = previewMode === "dark" ? "#FAFAFA" : "#1C1917";
  const previewMuted = previewMode === "dark" ? "#A1A1AA" : "#57534E";

  return (
    <div className="space-y-6">
      {/* Theme Palette Section */}
      <div className="admin-card space-y-6 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <Palette className="h-5 w-5 text-accent" />
            <div>
              <h3 className="text-base font-semibold text-primary">
                Color Palette &amp; Brand Theme
              </h3>
              <p className="text-xs text-muted">
                Admin-controlled global palette. Visitors can also toggle Light/Dark mode on the
                public site.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingTheme}
              onClick={() => saveTheme(DEFAULT_THEME_COLORS, true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 text-xs font-medium text-muted hover:text-primary disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Default</span>
            </button>
            <button
              type="button"
              disabled={savingTheme}
              onClick={() => saveTheme(themeColors)}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{savingTheme ? "Saving..." : "Save Palette"}</span>
            </button>
          </div>
        </div>

        {/* Visual Preset Swatch Cards */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Curated Presets
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEME_PRESETS.map((preset) => {
              const isSelected =
                preset.colors.accent.toUpperCase() === themeColors.accent.toUpperCase() &&
                preset.colors.canvas.toUpperCase() === themeColors.canvas.toUpperCase();
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setThemeColors(preset.colors);
                    applyThemeColors(preset.colors, false);
                  }}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-accent bg-accent/10"
                      : "border-border bg-canvas/60 hover:border-white/20"
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium text-primary">{preset.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {preset.colors.accent}
                    </p>
                  </div>
                  <div className="flex items-center -space-x-1.5">
                    {[
                      preset.colors.canvas,
                      preset.colors.surface,
                      preset.colors.accent,
                      preset.colors.info,
                    ].map((hex, i) => (
                      <span
                        key={i}
                        className="h-5 w-5 rounded-full border border-white/20 shadow-sm"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Hex Pickers */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Fine-Tune Colors
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                { key: "accent", label: "Accent (Primary)" },
                { key: "info", label: "Highlight / Info" },
                { key: "canvas", label: "Dark Canvas Bg" },
                { key: "surface", label: "Dark Card Surface" },
                { key: "border", label: "Dark Border" },
              ] as const
            ).map(({ key, label }) => {
              const safePickerHex = /^#[0-9a-fA-F]{6}$/.test(themeColors[key])
                ? themeColors[key]
                : DEFAULT_THEME_COLORS[key];
              return (
                <div
                  key={key}
                  className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5"
                >
                  <label className="block text-xs font-medium text-muted">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={safePickerHex}
                      onChange={(e) => updateThemeField(key, e.target.value.toUpperCase())}
                      className="h-9 w-11 cursor-pointer rounded-lg border border-border bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={themeColors[key]}
                      onChange={(e) => updateThemeField(key, e.target.value)}
                      maxLength={7}
                      className="input-field py-1.5 font-mono text-xs uppercase"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Preview Card */}
        <div className="space-y-2.5 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Live Palette Preview
            </p>
            <div className="inline-flex rounded-xl border border-border bg-canvas p-1 text-xs">
              <button
                type="button"
                onClick={() => setPreviewMode("dark")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium ${
                  previewMode === "dark" ? "bg-elevated text-primary" : "text-muted"
                }`}
              >
                <Moon className="h-3.5 w-3.5" /> Dark
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("light")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium ${
                  previewMode === "light" ? "bg-elevated text-primary" : "text-muted"
                }`}
              >
                <Sun className="h-3.5 w-3.5" /> Light
              </button>
            </div>
          </div>

          <div
            className="rounded-2xl border p-5 transition-colors"
            style={{ backgroundColor: previewBg, borderColor: previewBorder }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4"
              style={{ backgroundColor: previewSurface, borderColor: previewBorder }}
            >
              <div className="space-y-1">
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium"
                  style={{
                    color: themeColors.info,
                    backgroundColor: `${themeColors.accent}1F`,
                  }}
                >
                  Selected Works · Preview
                </span>
                <p className="text-sm font-semibold" style={{ color: previewText }}>
                  Distributed Inference &amp; Agent Platform
                </p>
                <p className="text-xs" style={{ color: previewMuted }}>
                  How cards, accents, and highlights appear to visitors in {previewMode} mode.
                </p>
              </div>
              <button
                type="button"
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-white"
                style={{ backgroundColor: themeColors.accent }}
              >
                Case Study
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Brand Logo Section */}
      <form onSubmit={uploadLogo} className="admin-card space-y-4 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-accent" />
            <h3 className="text-base font-semibold text-primary">Brand Logo</h3>
          </div>
          {hasLogo && (
            <button
              type="button"
              onClick={deleteLogo}
              className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-xs font-medium text-critical hover:bg-critical/20"
            >
              <Trash2 className="h-3.5 w-3.5" /> Reset to Default
            </button>
          )}
        </div>

        <div className="flex items-center gap-4">
          {hasLogo ? (
            <img
              src={`/api/v1/public/logo?t=${logoBust}`}
              alt="Active brand logo"
              className="h-14 w-14 rounded-xl border border-border bg-canvas object-contain p-1"
            />
          ) : (
            <span
              aria-hidden="true"
              className="h-14 w-14 rounded-xl border border-dashed border-border bg-canvas"
            />
          )}
          <span className="font-mono text-xs text-muted">
            {hasLogo ? "Custom logo active" : "No custom logo uploaded (blank default)"}
          </span>
        </div>

        <Dropzone
          file={logoFile}
          onFileSelect={setLogoFile}
          accept="image/png,image/svg+xml,image/webp,image/jpeg"
          label="Drop a new brand logo here or click to browse"
          hint="Updates header, footer, portal, and admin logos immediately (PNG, SVG, WebP)"
        />
        <button
          type="submit"
          disabled={!logoFile || uploadingLogo}
          className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-50"
        >
          {uploadingLogo ? "Uploading..." : "Upload Brand Logo"}
        </button>
      </form>
    </div>
  );
}
