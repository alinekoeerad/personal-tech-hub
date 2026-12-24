"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileDown, Menu, Search, X } from "lucide-react";
import { useBrandContext } from "@/components/Providers";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { PublicCommandPalette } from "@/components/ui/PublicCommandPalette";
import { ThemeModeToggle } from "@/components/ui/ThemeModeToggle";
import { fetchPublicPortfolioCached } from "@/lib/public-portfolio";

interface PublicHeaderProps {
  fullName?: string;
  hasResume?: boolean;
  hasSocialLinks?: boolean;
  activeSection?: string;
  onOpenPalette?: () => void;
}

interface PaletteProject {
  slug: string;
  name: string;
  description: string;
}

interface PaletteGaragePost {
  slug: string;
  title: string;
  summary: string;
  language: "en" | "fa";
}

export function PublicHeader({
  fullName,
  hasResume,
  hasSocialLinks,
  activeSection = "",
  onOpenPalette,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const managedExternally = fullName !== undefined;
  const siteMeta = useBrandContext();

  const [fetchedName, setFetchedName] = useState(siteMeta.fullName || "Ali Nekoee Rad");
  const [fetchedResume, setFetchedResume] = useState(Boolean(siteMeta.hasResume));
  const [fetchedSocial, setFetchedSocial] = useState(
    siteMeta.socialLinks
      ? Object.values(siteMeta.socialLinks).some(
          (v) => typeof v === "string" && v.trim() !== ""
        )
      : true
  );
  const [projects, setProjects] = useState<PaletteProject[]>([]);
  const [garagePosts, setGaragePosts] = useState<PaletteGaragePost[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (managedExternally) return;
    fetchPublicPortfolioCached().then((data) => {
      if (!data) return;
      if (data.profile?.full_name) setFetchedName(data.profile.full_name);
      setFetchedResume(Boolean(data.profile?.has_resume));
      const socials = data.profile?.social_links || {};
      setFetchedSocial(
        Object.values(socials).some((v) => typeof v === "string" && v.trim() !== "")
      );
      if (data.projects) setProjects(data.projects);
      if (data.garage_posts) setGaragePosts(data.garage_posts);
    });
  }, [managedExternally]);

  useEffect(() => {
    if (managedExternally) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [managedExternally]);

  const displayName = fullName ?? fetchedName;
  const showResume = hasResume ?? fetchedResume;
  const showContact = hasSocialLinks ?? fetchedSocial;

  const isProjectsActive = isHome
    ? activeSection === "projects"
    : pathname.startsWith("/projects");
  const isGarageActive = isHome
    ? activeSection === "garage"
    : pathname.startsWith("/garage");
  const isExperienceActive = isHome && activeSection === "experience";
  const isContactActive = isHome && activeSection === "contact";

  const handleOpenSearch = () => {
    if (onOpenPalette) {
      onOpenPalette();
    } else {
      setPaletteOpen(true);
    }
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.06] bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-6">
          <Link
            href="/"
            className="inline-flex min-w-0 items-center gap-2.5 font-mono text-sm font-medium tracking-tight text-primary transition hover:opacity-80"
          >
            <BrandLogo className="h-7 w-7 shrink-0" />
            <span className="truncate">{displayName}</span>
          </Link>

          <nav className="hidden shrink-0 items-center gap-5 text-xs font-medium text-muted md:flex">
            <Link
              href={isHome ? "#projects" : "/projects"}
              className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                isProjectsActive ? "text-primary" : ""
              }`}
            >
              {isProjectsActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
              <span>Projects</span>
            </Link>

            <Link
              href="/garage"
              className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                isGarageActive ? "text-primary" : ""
              }`}
            >
              {isGarageActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
              <span>Garage</span>
            </Link>

            <Link
              href={isHome ? "#experience" : "/#experience"}
              className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                isExperienceActive ? "text-primary" : ""
              }`}
            >
              {isExperienceActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
              <span>Experience</span>
            </Link>

            {showContact && (
              <Link
                href={isHome ? "#contact" : "/#contact"}
                className={`inline-flex items-center gap-1.5 transition hover:text-primary ${
                  isContactActive ? "text-primary" : ""
                }`}
              >
                {isContactActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                <span>Contact</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleOpenSearch}
              className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-muted hover:border-white/20 hover:text-primary"
              aria-label="Quick search"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="text-[10px] text-muted/80">Ctrl K</kbd>
            </button>

            <ThemeModeToggle compact />

            {showResume && (
              <a
                href="/api/v1/public/resume"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-primary hover:bg-white/[0.1]"
              >
                <FileDown className="h-3.5 w-3.5 text-accent" />
                <span>CV</span>
              </a>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-2 md:hidden">
            <ThemeModeToggle compact />

            <button
              type="button"
              onClick={handleOpenSearch}
              className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-muted hover:border-white/20 hover:text-primary"
              aria-label="Quick search"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Toggle menu"
              className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-primary hover:border-white/20"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <>
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-30 bg-black/55 backdrop-blur-[2px] md:hidden"
          />
          <nav
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-16 z-40 space-y-1.5 border-b border-white/[0.08] bg-canvas/95 px-6 py-4 backdrop-blur-xl md:hidden"
          >
            <Link
              href={isHome ? "#projects" : "/projects"}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isProjectsActive
                  ? "bg-white/[0.08] text-primary"
                  : "text-muted hover:bg-white/[0.04] hover:text-primary"
              }`}
            >
              <span>Projects</span>
              {isProjectsActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
            </Link>

            <Link
              href="/garage"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isGarageActive
                  ? "bg-white/[0.08] text-primary"
                  : "text-muted hover:bg-white/[0.04] hover:text-primary"
              }`}
            >
              <span>Garage</span>
              {isGarageActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
            </Link>

            <Link
              href={isHome ? "#experience" : "/#experience"}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isExperienceActive
                  ? "bg-white/[0.08] text-primary"
                  : "text-muted hover:bg-white/[0.04] hover:text-primary"
              }`}
            >
              <span>Experience</span>
              {isExperienceActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
            </Link>

            {showContact && (
              <Link
                href={isHome ? "#contact" : "/#contact"}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isContactActive
                    ? "bg-white/[0.08] text-primary"
                    : "text-muted hover:bg-white/[0.04] hover:text-primary"
                }`}
              >
                <span>Contact</span>
                {isContactActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
              </Link>
            )}

            {showResume && (
              <a
                href="/api/v1/public/resume"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="btn-press mt-2 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-primary hover:bg-white/[0.1]"
              >
                <FileDown className="h-4 w-4 text-accent" />
                <span>CV</span>
              </a>
            )}
          </nav>
        </>
      )}
      <div aria-hidden="true" className="h-16" />

      {!managedExternally && (
        <PublicCommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          projects={projects}
          garagePosts={garagePosts}
          hasResume={showResume}
        />
      )}
    </>
  );
}
