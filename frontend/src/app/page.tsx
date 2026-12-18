"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Award,
  Briefcase,
  Code2,
  Cpu,
  FileDown,
  GraduationCap,
  Terminal,
  X,
} from "lucide-react";

interface Profile {
  full_name: string;
  headline: string;
  bio_markdown: string;
  has_resume: boolean;
  social_links: Record<string, string>;
}

interface Entry {
  id: string;
  entry_type: "experience" | "education" | "skill" | "achievement";
  title: string;
  subtitle: string;
  description: string;
}

interface MediaItem {
  id: string;
  media_type: "image" | "video";
  caption: string;
}

interface PublicProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  tech_stack: string[];
  github_url: string;
  media: MediaItem[];
}

const fallbackProfile: Profile = {
  full_name: "Ali Nekoeerad",
  headline: "Software & AI Systems Engineer",
  bio_markdown:
    "Designing resilient Go/Python backend systems, self-hosted container platforms, observability pipelines, and agentic AI workflows.",
  has_resume: false,
  social_links: { github: "https://github.com/alinekoeerad" },
};

export default function PortfolioHomePage() {
  const [profile, setProfile] = useState<Profile>(fallbackProfile);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);

  useEffect(() => {
    fetch("/api/v1/public/portfolio")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.profile) setProfile(data.profile);
        if (data.entries) setEntries(data.entries);
        if (data.projects) setProjects(data.projects);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const experiences = entries.filter((e) => e.entry_type === "experience");
  const skills = entries.filter((e) => e.entry_type === "skill");
  const education = entries.filter((e) => e.entry_type === "education");
  const achievements = entries.filter((e) => e.entry_type === "achievement");

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <a
            href="#"
            className="font-mono text-sm font-medium tracking-tight text-primary transition hover:opacity-80"
          >
            {profile.full_name}
          </a>

          <nav className="flex items-center gap-6 text-xs font-medium text-muted">
            <a href="#projects" className="transition hover:text-primary">
              Projects
            </a>
            <a href="#experience" className="transition hover:text-primary">
              Experience
            </a>
            {profile.has_resume && (
              <a
                href="/api/v1/public/resume"
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-primary hover:bg-white/[0.1]"
              >
                <FileDown className="h-3.5 w-3.5 text-accent" />
                <span>Resume PDF</span>
              </a>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col px-6 pb-20 pt-16 sm:pt-24">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", duration: 0.45, bounce: 0 }}
          className="max-w-3xl space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-muted">
            <Terminal className="h-3.5 w-3.5 text-accent" />
            <span>{profile.headline}</span>
          </div>

          <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-primary sm:text-5xl lg:text-6xl">
            Building resilient backend infrastructure and agentic AI systems.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            {profile.bio_markdown}
          </p>
        </motion.section>

        <section id="projects" className="mt-24 space-y-8 scroll-mt-24">
          <div className="flex items-end justify-between border-b border-white/[0.07] pb-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-primary">Selected Works</h2>
              <p className="mt-1 text-xs text-muted">
                Systems engineering, distributed backends, and applied AI architecture.
              </p>
            </div>
          </div>

          {projects.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-sm text-muted">
              Selected engineering case studies will appear here shortly.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="glass-card group flex flex-col justify-between rounded-2xl p-6"
                >
                  <div>
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-canvas/80">
                        <Cpu className="h-4 w-4 text-accent" />
                      </div>
                      {project.github_url && (
                        <a
                          href={project.github_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-press inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-xs text-muted hover:border-white/20 hover:text-primary"
                        >
                          <span>GitHub</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    <Link
                      href={`/projects/${project.slug}`}
                      className="block text-lg font-semibold tracking-tight text-primary transition hover:text-accent"
                    >
                      {project.name}
                    </Link>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {project.description}
                    </p>

                    {project.media.length > 0 && (
                      <div className="mt-5 space-y-3">
                        {project.media.map((m) =>
                          m.media_type === "video" ? (
                            <video
                              key={m.id}
                              controls
                              className="w-full rounded-xl border border-white/10 bg-canvas"
                              src={`/api/v1/public/media/${m.id}`}
                            />
                          ) : (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setLightbox({
                                  src: `/api/v1/public/media/${m.id}`,
                                  caption: m.caption || project.name,
                                })
                              }
                              className="block w-full overflow-hidden rounded-xl border border-white/10 bg-canvas text-left transition hover:border-white/25"
                            >
                              <img
                                src={`/api/v1/public/media/${m.id}`}
                                alt={m.caption || project.name}
                                className="max-h-60 w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                              />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2">
                    {project.tech_stack.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {project.tech_stack.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-lg border border-white/[0.08] bg-canvas/80 px-2.5 py-1 font-mono text-[11px] text-muted"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span />
                    )}
                    <Link
                      href={`/projects/${project.slug}`}
                      className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
                    >
                      <span>Case Study</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {(experiences.length > 0 ||
          skills.length > 0 ||
          education.length > 0 ||
          achievements.length > 0) && (
          <section id="experience" className="mt-24 space-y-8 scroll-mt-24">
            <div className="border-b border-white/[0.07] pb-4">
              <h2 className="text-xl font-semibold tracking-tight text-primary">
                Background &amp; Capabilities
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {experiences.length > 0 && (
                <div className="glass-card rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <Briefcase className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Experience</h3>
                  </div>
                  <div className="relative space-y-5 border-l border-white/10 pl-5">
                    {experiences.map((e) => (
                      <div key={e.id} className="relative">
                        <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-accent bg-canvas" />
                        <p className="text-sm font-medium text-primary">{e.title}</p>
                        <p className="mt-0.5 font-mono text-xs text-info">{e.subtitle}</p>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">
                          {e.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {skills.length > 0 && (
                <div className="glass-card rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <Code2 className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Technical Skills</h3>
                  </div>
                  <div className="space-y-4">
                    {skills.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-3"
                      >
                        <p className="text-xs font-semibold text-primary">{s.title}</p>
                        <p className="mt-1 font-mono text-xs leading-relaxed text-muted">
                          {s.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {education.length > 0 && (
                <div className="glass-card rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <GraduationCap className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Education</h3>
                  </div>
                  <div className="space-y-4">
                    {education.map((ed) => (
                      <div key={ed.id}>
                        <p className="text-sm font-medium text-primary">{ed.title}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted">{ed.subtitle}</p>
                        {ed.description && (
                          <p className="mt-1 text-xs text-muted">{ed.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {achievements.length > 0 && (
                <div className="glass-card rounded-2xl p-6">
                  <div className="mb-5 flex items-center gap-2.5">
                    <Award className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-semibold text-primary">Achievements</h3>
                  </div>
                  <div className="space-y-4">
                    {achievements.map((a) => (
                      <div key={a.id}>
                        <p className="text-sm font-medium text-primary">{a.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted">{a.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        <footer className="mt-24 flex items-center justify-between border-t border-white/[0.07] pt-8 text-xs text-muted">
          <div className="flex items-center gap-2 font-mono">
            <Code2 className="h-4 w-4 text-accent" />
            <span>{profile.full_name}</span>
          </div>
          {profile.social_links?.github && (
            <a
              href={profile.social_links.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono transition hover:text-primary"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
        </footer>
      </main>

      <AnimatePresence>
        {lightbox && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightbox(null)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
              className="glass-panel relative z-10 max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl p-2"
            >
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="btn-press absolute right-4 top-4 z-10 rounded-full border border-white/15 bg-black/70 p-2 text-primary backdrop-blur-md hover:bg-black"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={lightbox.src}
                alt={lightbox.caption}
                className="max-h-[78vh] w-auto rounded-xl object-contain"
              />
              {lightbox.caption && (
                <p className="px-3 py-2 text-center font-mono text-xs text-muted">
                  {lightbox.caption}
                </p>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
