"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileDown, Search } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { PublicCommandPalette } from "@/components/ui/PublicCommandPalette";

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

  const [fetchedName, setFetchedName] = useState("Ali Nekoee Rad");
  const [fetchedResume, setFetchedResume] = useState(false);
  const [fetchedSocial, setFetchedSocial] = useState(true);
  const [projects, setProjects] = useState<PaletteProject[]>([]);
  const [garagePosts, setGaragePosts] = useState<PaletteGaragePost[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    if (managedExternally) return;
    fetch("/api/v1/public/portfolio")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.profile?.full_name) setFetchedName(data.profile.full_name);
        setFetchedResume(Boolean(data.profile?.has_resume));
        const socials = data.profile?.social_links || {};
        setFetchedSocial(Object.values(socials).some((v) => typeof v === "string" && v.trim() !== ""));
        if (data.projects) setProjects(data.projects);
        if (data.garage_posts) setGaragePosts(data.garage_posts);
      })
      .catch(() => {});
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

          <nav className="flex shrink-0 items-center gap-4 text-xs font-medium text-muted sm:gap-5">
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
              className={`hidden items-center gap-1.5 transition hover:text-primary sm:inline-flex ${
                isExperienceActive ? "text-primary" : ""
              }`}
            >
              {isExperienceActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
              <span>Experience</span>
            </Link>

            {showContact && (
              <Link
                href={isHome ? "#contact" : "/#contact"}
                className={`hidden items-center gap-1.5 transition hover:text-primary md:inline-flex ${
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
              <kbd className="hidden text-[10px] text-muted/80 sm:inline">Ctrl K</kbd>
            </button>

            {showResume && (
              <a
                href="/api/v1/public/resume"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-primary hover:bg-white/[0.1]"
              >
                <FileDown className="h-3.5 w-3.5 text-accent" />
                <span className="hidden sm:inline">Resume PDF</span>
                <span className="sm:hidden">CV</span>
              </a>
            )}
          </nav>
        </div>
      </header>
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
