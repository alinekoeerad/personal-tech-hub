import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--bg-canvas-rgb) / <alpha-value>)",
        surface: "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        elevated: "var(--bg-elevated)",
        border: "rgb(var(--border-rgb) / <alpha-value>)",
        primary: "var(--text-primary)",
        muted: "var(--text-muted)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        healthy: "var(--status-healthy)",
        warning: "var(--status-warning)",
        critical: "var(--status-critical)",
        info: "rgb(var(--status-info-rgb) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
        fa: ["var(--font-vazirmatn)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
