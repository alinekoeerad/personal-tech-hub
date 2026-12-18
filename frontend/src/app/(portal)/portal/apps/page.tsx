"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cpu, ExternalLink, PauseCircle, Sparkles } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { StatusPill } from "@/components/ui/StatusPill";

interface PortalApp {
  id: string;
  slug: string;
  name: string;
  description: string;
  public_host_or_path: string;
  maintenance_mode: boolean;
  tech_stack: string[];
}

export default function PortalAppsPage() {
  const router = useRouter();
  const [apps, setApps] = useState<PortalApp[]>([]);
  const [principal, setPrincipal] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ apps: PortalApp[]; principal: string }>("/api/v1/hub/apps")
      .then((res) => {
        setApps(res.apps);
        setPrincipal(res.principal);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Hosted Apps &amp; AI Demos
          </h1>
          <p className="mt-1 font-mono text-xs text-muted">
            {principal ? `Authenticated workspace: ${principal}` : "Loading workspace..."}
          </p>
        </div>
        <StatusPill label={`${apps.length} Permitted`} variant="info" />
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="glass-card h-48 animate-pulse rounded-2xl p-6" />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Sparkles className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium text-primary">No applications assigned</p>
          <p className="mt-1 text-xs text-muted">
            No hosted applications are currently assigned to your session.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {apps.map((app) => (
            <article
              key={app.id}
              className="glass-card flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-canvas">
                    <Cpu className="h-4 w-4 text-accent" />
                  </div>
                  {app.maintenance_mode ? (
                    <StatusPill label="Maintenance" variant="warning" />
                  ) : (
                    <StatusPill label="Ready" variant="healthy" pulse />
                  )}
                </div>

                <h2 className="text-base font-semibold tracking-tight text-primary">{app.name}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  {app.description || "Hosted service protected by central ForwardAuth."}
                </p>

                {app.tech_stack?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {app.tech_stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-lg border border-white/[0.07] bg-canvas/80 px-2 py-0.5 font-mono text-[11px] text-muted"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-col gap-2">
                {app.maintenance_mode ? (
                  <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-4 py-2.5 text-xs font-medium text-warning">
                    <PauseCircle className="h-4 w-4" />
                    <span>Temporarily Paused</span>
                  </div>
                ) : (
                  <a
                    href={app.public_host_or_path || `/apps/${app.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-medium text-white hover:bg-accent/90"
                  >
                    <span>Launch Application</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <Link
                  href={`/projects/${app.slug}`}
                  className="btn-press inline-flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs text-muted hover:text-primary"
                >
                  View Project Overview
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
