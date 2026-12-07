"use client";

import { useEffect, useState } from "react";
import { Award, Briefcase, Code2, Cpu, FileDown, GraduationCap, Terminal } from "lucide-react";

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

  const experiences = entries.filter((e) => e.entry_type === "experience");
  const skills = entries.filter((e) => e.entry_type === "skill");
  const education = entries.filter((e) => e.entry_type === "education");
  const achievements = entries.filter((e) => e.entry_type === "achievement");

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-6 py-14">
      <div>
        <header className="flex items-center justify-between border-b border-border pb-6">
          <span className="font-mono text-sm font-medium tracking-tight text-primary">
            {profile.full_name}
          </span>
          <nav className="flex items-center gap-6 text-sm text-muted">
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-primary transition hover:bg-elevated"
              >
                <FileDown className="h-3.5 w-3.5 text-accent" />
                <span>Resume PDF</span>
              </a>
            )}
          </nav>
        </header>

        <section className="my-16 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-muted">
            <Terminal className="h-3.5 w-3.5 text-accent" />
            <span>{profile.headline}</span>
          </div>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-primary sm:text-5xl">
            Building resilient backend infrastructure and agentic AI systems.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted">{profile.bio_markdown}</p>
        </section>

        <section id="projects" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-primary">Selected Works</h2>
            <span className="font-mono text-xs text-muted">Architecture &amp; Case Studies</span>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">
              Public showcase projects will appear here once published in Content CMS.
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="rounded-xl border border-border bg-surface p-6 transition hover:bg-elevated/70"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-canvas">
                      <Cpu className="h-5 w-5 text-accent" />
                    </div>
                    {project.github_url && (
                      <a
                        href={project.github_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-muted hover:text-primary"
                      >
                        GitHub &rarr;
                      </a>
                    )}
                  </div>
                  <h3 className="text-base font-medium text-primary">{project.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{project.description}</p>

                  {project.media.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {project.media.map((m) =>
                        m.media_type === "video" ? (
                          <video
                            key={m.id}
                            controls
                            className="w-full rounded-lg border border-border bg-canvas"
                            src={`/api/v1/public/media/${m.id}`}
                          />
                        ) : (
                          <img
                            key={m.id}
                            src={`/api/v1/public/media/${m.id}`}
                            alt={m.caption || project.name}
                            className="w-full rounded-lg border border-border object-cover"
                          />
                        )
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {project.tech_stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-border bg-canvas px-2 py-0.5 font-mono text-xs text-muted"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {(experiences.length > 0 || skills.length > 0 || education.length > 0 || achievements.length > 0) && (
          <section id="experience" className="mt-16 grid gap-6 sm:grid-cols-2">
            {experiences.length > 0 && (
              <div className="rounded-xl border border-border bg-surface p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-accent" />
                  <h2 className="text-sm font-medium text-primary">Experience</h2>
                </div>
                <div className="space-y-4">
                  {experiences.map((e) => (
                    <div key={e.id}>
                      <p className="text-sm font-medium text-primary">{e.title}</p>
                      <p className="font-mono text-xs text-info">{e.subtitle}</p>
                      <p className="mt-1 text-xs text-muted">{e.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {skills.length > 0 && (
              <div className="rounded-xl border border-border bg-surface p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-accent" />
                  <h2 className="text-sm font-medium text-primary">Technical Skills</h2>
                </div>
                <div className="space-y-3">
                  {skills.map((s) => (
                    <div key={s.id}>
                      <p className="text-xs font-medium text-primary">{s.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted">{s.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {education.length > 0 && (
              <div className="rounded-xl border border-border bg-surface p-6">
                <div className="mb-4 flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-accent" />
                  <h2 className="text-sm font-medium text-primary">Education</h2>
                </div>
                <div className="space-y-3">
                  {education.map((ed) => (
                    <div key={ed.id}>
                      <p className="text-sm font-medium text-primary">{ed.title}</p>
                      <p className="font-mono text-xs text-muted">{ed.subtitle}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {achievements.length > 0 && (
              <div className="rounded-xl border border-border bg-surface p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Award className="h-4 w-4 text-accent" />
                  <h2 className="text-sm font-medium text-primary">Achievements</h2>
                </div>
                <div className="space-y-3">
                  {achievements.map((a) => (
                    <div key={a.id}>
                      <p className="text-sm font-medium text-primary">{a.title}</p>
                      <p className="text-xs text-muted">{a.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      <footer className="mt-20 flex items-center justify-between border-t border-border pt-6 text-xs text-muted">
        <div className="flex items-center gap-2 font-mono">
          <Code2 className="h-4 w-4 text-accent" />
          <span>{profile.full_name}</span>
        </div>
        {profile.social_links?.github && (
          <a
            href={profile.social_links.github}
            target="_blank"
            rel="noreferrer"
            className="font-mono hover:text-primary"
          >
            GitHub
          </a>
        )}
      </footer>
    </main>
  );
}
