"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Cpu, ExternalLink, FolderOpen, PauseCircle } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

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
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-lg font-semibold text-primary">Hosted Apps &amp; AI Demos</h1>
          <p className="font-mono text-xs text-muted">
            {principal ? `Session: ${principal}` : "Loading workspace..."}
          </p>
        </div>
        <Link
          href="/portal/files"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Shared Files</span>
        </Link>
      </header>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-muted">
          Loading permitted applications...
        </div>
      ) : apps.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted">
          No hosted applications are currently assigned to your session.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {apps.map((app) => (
            <article
              key={app.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-canvas">
                    <Cpu className="h-4 w-4 text-accent" />
                  </div>
                  {app.maintenance_mode && (
                    <span className="inline-flex items-center gap-1 rounded border border-warning/40 bg-warning/10 px-2 py-0.5 font-mono text-[11px] text-warning">
                      <PauseCircle className="h-3 w-3" />
                      Maintenance
                    </span>
                  )}
                </div>
                <h2 className="text-sm font-semibold text-primary">{app.name}</h2>
                <p className="mt-1 text-xs text-muted">
                  {app.description || "Hosted service protected by central ForwardAuth."}
                </p>
              </div>

              <div className="mt-5">
                {app.public_host_or_path && !app.maintenance_mode ? (
                  <a
                    href={app.public_host_or_path}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
                  >
                    <span>Launch App</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="font-mono text-[11px] text-muted">
                    {app.maintenance_mode ? "Temporarily paused" : "No public endpoint"}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
