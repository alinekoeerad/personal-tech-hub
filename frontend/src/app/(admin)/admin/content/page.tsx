"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { apiFetch, ApiError } from "@/lib/api";
import { DEFAULT_THEME_COLORS, mergeThemeColors, ThemeColors } from "@/lib/theme";
import { AppearanceTab } from "@/components/admin/cms/AppearanceTab";
import { EntriesTab } from "@/components/admin/cms/EntriesTab";
import { GarageTab } from "@/components/admin/cms/GarageTab";
import { ProfileTab } from "@/components/admin/cms/ProfileTab";
import { ProjectsTab } from "@/components/admin/cms/ProjectsTab";
import { AdminGaragePost, AdminProject, Entry } from "@/components/admin/cms/types";

const cmsTabs = [
  { key: "profile", label: "Profile & Resume" },
  { key: "appearance", label: "Appearance & Theme" },
  { key: "entries", label: "Experience & Skills" },
  { key: "media", label: "Project Pages & Media" },
  { key: "garage", label: "Garage (Blog)" },
] as const;

type TabKey = (typeof cmsTabs)[number]["key"];

function isValidTab(value: string | null): value is TabKey {
  return cmsTabs.some((t) => t.key === value);
}

function AdminContentCMSInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<TabKey>(isValidTab(initialTab) ? initialTab : "profile");

  useEffect(() => {
    const t = searchParams.get("tab");
    if (isValidTab(t)) setTab(t);
  }, [searchParams]);

  // Profile state
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [heroTitle, setHeroTitle] = useState("");
  const [bio, setBio] = useState("");
  const [bioDirection, setBioDirection] = useState<"ltr" | "rtl">("ltr");
  const [github, setGithub] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [email, setEmail] = useState("");
  const [telegram, setTelegram] = useState("");
  const [website, setWebsite] = useState("");
  const [hasAvatar, setHasAvatar] = useState(false);
  const [hasLogo, setHasLogo] = useState(false);
  const [hasResume, setHasResume] = useState(false);
  const [themeColors, setThemeColors] = useState<ThemeColors>(DEFAULT_THEME_COLORS);

  // Collections state
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [garagePosts, setGaragePosts] = useState<AdminGaragePost[]>([]);
  const [selectedGarageId, setSelectedGarageId] = useState("");

  const loadAll = useCallback(
    async (preserveProjectId?: string, preserveGarageId?: string) => {
      try {
        const [pubRes, projRes, garageRes] = await Promise.all([
          apiFetch<{
            profile: {
              full_name: string;
              headline: string;
              hero_title?: string;
              bio_markdown: string;
              bio_direction?: "ltr" | "rtl";
              has_avatar?: boolean;
              has_logo?: boolean;
              has_resume?: boolean;
              social_links: Record<string, string>;
              theme_colors?: Record<string, string>;
            };
            entries: Entry[];
          }>("/api/v1/public/portfolio"),
          apiFetch<{ projects: AdminProject[] }>("/api/v1/admin/content/projects"),
          apiFetch<{ posts: AdminGaragePost[] }>("/api/v1/admin/content/garage"),
        ]);

        setFullName(pubRes.profile.full_name);
        setHeadline(pubRes.profile.headline);
        setHeroTitle(pubRes.profile.hero_title || "");
        setBio(pubRes.profile.bio_markdown);
        setBioDirection(pubRes.profile.bio_direction === "rtl" ? "rtl" : "ltr");
        setHasAvatar(Boolean(pubRes.profile.has_avatar));
        setHasLogo(Boolean(pubRes.profile.has_logo));
        setHasResume(Boolean(pubRes.profile.has_resume));
        setGithub(pubRes.profile.social_links?.github || "");
        setLinkedin(pubRes.profile.social_links?.linkedin || "");
        setEmail(pubRes.profile.social_links?.email || "");
        setTelegram(pubRes.profile.social_links?.telegram || "");
        setWebsite(pubRes.profile.social_links?.website || "");
        setThemeColors(mergeThemeColors(pubRes.profile.theme_colors));
        setEntries(pubRes.entries || []);

        const list = projRes.projects || [];
        setProjects(list);
        setSelectedProjectId((prev) => preserveProjectId || prev || list[0]?.id || "");

        const gList = garageRes.posts || [];
        setGaragePosts(gList);
        setSelectedGarageId((prev) =>
          preserveGarageId !== undefined ? preserveGarageId : prev || gList[0]?.id || ""
        );
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          router.push("/login");
        }
      }
    },
    [router]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function handleTabChange(next: TabKey) {
    setTab(next);
    router.replace(`/admin/content?tab=${next}`, { scroll: false });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-primary">
          Content &amp; Portfolio CMS
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Manage your public portfolio, brand appearance, project case studies, and Garage posts.
        </p>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
        {cmsTabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => handleTabChange(t.key)}
              className={`relative rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                active ? "text-primary" : "text-muted hover:text-primary"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="cms-tab-pill"
                  transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  className="absolute inset-0 rounded-lg border border-border bg-elevated"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "profile" && (
        <ProfileTab
          fullName={fullName}
          setFullName={setFullName}
          headline={headline}
          setHeadline={setHeadline}
          heroTitle={heroTitle}
          setHeroTitle={setHeroTitle}
          bio={bio}
          setBio={setBio}
          bioDirection={bioDirection}
          setBioDirection={setBioDirection}
          github={github}
          setGithub={setGithub}
          linkedin={linkedin}
          setLinkedin={setLinkedin}
          email={email}
          setEmail={setEmail}
          telegram={telegram}
          setTelegram={setTelegram}
          website={website}
          setWebsite={setWebsite}
          hasAvatar={hasAvatar}
          setHasAvatar={setHasAvatar}
          hasResume={hasResume}
          setHasResume={setHasResume}
        />
      )}

      {tab === "appearance" && (
        <AppearanceTab
          hasLogo={hasLogo}
          setHasLogo={setHasLogo}
          themeColors={themeColors}
          setThemeColors={setThemeColors}
        />
      )}

      {tab === "entries" && (
        <EntriesTab entries={entries} onReload={() => loadAll(selectedProjectId)} />
      )}

      {tab === "media" && (
        <ProjectsTab
          projects={projects}
          selectedProjectId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          onReload={(id) => loadAll(id ?? selectedProjectId)}
        />
      )}

      {tab === "garage" && (
        <GarageTab
          garagePosts={garagePosts}
          selectedGarageId={selectedGarageId}
          onSelectGarageId={setSelectedGarageId}
          onReload={(gid) => loadAll(selectedProjectId, gid)}
        />
      )}
    </div>
  );
}

export default function AdminContentCMSPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-xs text-muted">Loading CMS...</div>}>
      <AdminContentCMSInner />
    </Suspense>
  );
}
