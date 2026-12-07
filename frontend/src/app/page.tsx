import { Code2, Cpu, Terminal } from "lucide-react";

const featuredProjects = [
  {
    title: "Agentic AI Workflow Engine",
    summary: "Multi-step LLM orchestration with deterministic tool execution and observability.",
    stack: ["Go", "Python", "Docker", "PostgreSQL"],
  },
  {
    title: "Distributed Load Analyzer",
    summary: "Automated k6 performance testing pipeline integrated with Prometheus and Grafana.",
    stack: ["k6", "Prometheus", "Grafana", "Go"],
  },
];

export default function PortfolioHomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-6 py-14">
      <header className="flex items-center justify-between border-b border-border pb-6">
        <span className="font-mono text-sm font-medium tracking-tight text-primary">
          Ali Nekoeerad
        </span>
        <nav className="flex items-center gap-6 text-sm text-muted">
          <a href="#projects" className="transition hover:text-primary">
            Projects
          </a>
          <a href="#skills" className="transition hover:text-primary">
            Architecture
          </a>
        </nav>
      </header>

      <section className="my-16 space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-muted">
          <Terminal className="h-3.5 w-3.5 text-accent" />
          <span>Software &amp; AI Systems Engineering</span>
        </div>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-primary sm:text-5xl">
          Building resilient backend infrastructure and agentic AI systems.
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted">
          Focused on distributed systems, containerized platforms, observability pipelines, and
          production-grade LLM tooling.
        </p>
      </section>

      <section id="projects" className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium text-primary">Selected Works</h2>
          <span className="font-mono text-xs text-muted">Case Studies &amp; Demos</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {featuredProjects.map((project) => (
            <article
              key={project.title}
              className="rounded-xl border border-border bg-surface p-6 transition hover:bg-elevated"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-canvas">
                <Cpu className="h-5 w-5 text-accent" />
              </div>
              <h3 className="text-base font-medium text-primary">{project.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{project.summary}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {project.stack.map((tech) => (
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
      </section>

      <footer
        id="skills"
        className="mt-20 flex items-center justify-between border-t border-border pt-6 text-xs text-muted"
      >
        <div className="flex items-center gap-2 font-mono">
          <Code2 className="h-4 w-4 text-accent" />
          <span>Personal Tech Hub</span>
        </div>
        <span>Portfolio v3 Showcase Preview</span>
      </footer>
    </main>
  );
}
