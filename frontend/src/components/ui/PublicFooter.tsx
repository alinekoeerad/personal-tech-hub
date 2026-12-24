"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  ArrowUpRight,
  Code2,
  FileDown,
  Globe,
  Linkedin,
  Mail,
  Search,
  Send,
} from "lucide-react";
import { useBrandContext } from "@/components/Providers";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { FooterAiTexture } from "@/components/ui/FooterAiTexture";
import { fetchPublicPortfolioCached } from "@/lib/public-portfolio";

interface PublicFooterProps {
  fullName?: string;
  headline?: string;
  hasResume?: boolean;
  socialLinks?: Record<string, string>;
  onOpenPalette?: () => void;
}

interface SocialItem {
  key: string;
  label: string;
  href: string;
  external: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

function buildSocialItems(socialLinks?: Record<string, string>): SocialItem[] {
  if (!socialLinks) return [];
  const items: SocialItem[] = [];
  const github = socialLinks.github?.trim();
  const linkedin = socialLinks.linkedin?.trim();
  const email = socialLinks.email?.trim();
  const telegram = socialLinks.telegram?.trim();
  const website = socialLinks.website?.trim();

  if (github) {
    items.push({ key: "github", label: "GitHub", href: github, external: true, icon: Code2 });
  }
  if (linkedin) {
    items.push({
      key: "linkedin",
      label: "LinkedIn",
      href: linkedin,
      external: true,
      icon: Linkedin,
    });
  }
  if (email) {
    const mailHref = email.startsWith("mailto:") ? email : `mailto:${email}`;
    items.push({
      key: "email",
      label: email.replace(/^mailto:/i, ""),
      href: mailHref,
      external: false,
      icon: Mail,
    });
  }
  if (telegram) {
    items.push({ key: "telegram", label: "Telegram", href: telegram, external: true, icon: Send });
  }
  if (website) {
    items.push({ key: "website", label: "Website", href: website, external: true, icon: Globe });
  }
  return items;
}

export function PublicFooter({
  fullName,
  headline,
  hasResume,
  socialLinks,
  onOpenPalette,
}: PublicFooterProps) {
  const managedExternally = fullName !== undefined;
  const siteMeta = useBrandContext();
  const [fetchedName, setFetchedName] = useState(siteMeta.fullName || "Ali Nekoee Rad");
  const [fetchedHeadline, setFetchedHeadline] = useState(
    siteMeta.headline || "Software & AI Systems Engineer"
  );
  const [fetchedResume, setFetchedResume] = useState(Boolean(siteMeta.hasResume));
  const [fetchedSocial, setFetchedSocial] = useState<Record<string, string>>(
    siteMeta.socialLinks || {}
  );

  useEffect(() => {
    if (managedExternally) return;
    fetchPublicPortfolioCached().then((data) => {
      if (!data?.profile) return;
      if (data.profile.full_name) setFetchedName(data.profile.full_name);
      if (data.profile.headline) setFetchedHeadline(data.profile.headline);
      setFetchedResume(Boolean(data.profile.has_resume));
      setFetchedSocial(data.profile.social_links || {});
    });
  }, [managedExternally]);

  const displayName = fullName ?? fetchedName;
  const displayHeadline = headline ?? fetchedHeadline;
  const showResume = hasResume ?? fetchedResume;
  const socialItems = buildSocialItems(socialLinks ?? fetchedSocial);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer
      id="contact"
      className="relative mx-auto mt-20 w-full max-w-5xl scroll-mt-24 px-6 pb-10"
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-surface/60 px-6 py-9 backdrop-blur-md sm:px-8">
        <div
          aria-hidden="true"
          className="footer-ai-mask pointer-events-none absolute inset-0 opacity-35"
        >
          <FooterAiTexture />
        </div>

        <div className="relative z-10 grid gap-8 md:grid-cols-[1.3fr_0.85fr_1.05fr]">
          {/* Column 1: Brand & Status */}
          <div className="min-w-0 space-y-3">
            <Link
              href="/"
              className="flex items-center gap-3 transition hover:opacity-90"
            >
              <BrandLogo className="h-8 w-8 shrink-0" />
              <p className="truncate text-sm font-semibold tracking-tight text-primary">
                {displayName}
              </p>
            </Link>

            <p className="break-words text-xs leading-relaxed text-muted">
              {displayHeadline}
            </p>

            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-canvas/70 px-3 py-1 font-mono text-[11px] text-muted">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-healthy" />
              <span>Active · Engineering &amp; AI Systems</span>
            </div>
          </div>

          {/* Column 2: Navigation */}
          <div className="min-w-0 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted/80">
              Navigation
            </p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-muted">
              <li>
                <Link href="/" className="transition hover:text-primary">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/projects" className="transition hover:text-primary">
                  Projects
                </Link>
              </li>
              <li>
                <Link href="/garage" className="transition hover:text-primary">
                  The Garage
                </Link>
              </li>
              <li>
                <Link href="/#experience" className="transition hover:text-primary">
                  Experience
                </Link>
              </li>
              {showResume && (
                <li>
                  <a
                    href="/api/v1/public/resume"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-accent transition hover:underline"
                  >
                    <FileDown className="h-3 w-3" />
                    <span>CV</span>
                  </a>
                </li>
              )}
              {onOpenPalette && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenPalette}
                    className="inline-flex items-center gap-1 transition hover:text-primary"
                  >
                    <Search className="h-3 w-3" />
                    <span>Search (Ctrl K)</span>
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Column 3: Connect */}
          <div className="min-w-0 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted/80">
              Connect
            </p>
            {socialItems.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {socialItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.key}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-canvas/70 px-3 py-1.5 font-mono text-[11px] text-muted transition hover:border-white/25 hover:text-primary"
                    >
                      <Icon className="h-3.5 w-3.5 text-accent" />
                      <span className="max-w-[160px] truncate">{item.label}</span>
                      {item.external && <ArrowUpRight className="h-3 w-3 opacity-70" />}
                    </a>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted">Direct links available in profile.</p>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="relative z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 text-xs text-muted">
          <p suppressHydrationWarning className="font-mono text-[11px]">
            &copy; {new Date().getFullYear()} {displayName}. Built with Personal Tech Hub.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={scrollToTop}
              className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-muted transition hover:border-white/20 hover:text-primary"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>Top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
