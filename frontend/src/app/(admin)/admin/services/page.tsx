"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Power, RotateCw, Server, Terminal } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface DiscoveredContainer {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
}

interface ServiceRecord {
  id: string;
  slug: string;
  name: string;
  type: "showcase" | "hosted_app";
  access_mode: "public" | "recruiter" | "specific_users" | "private";
  container_name: string;
  public_host_or_path: string;
  maintenance_mode: boolean;
  live_state: string;
  live_status: string;
}

export default function AdminServicesPage() {
  const router = useRouter();
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [containers, setContainers] = useState<DiscoveredContainer[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<"hosted_app" | "showcase">("hosted_app");
  const [accessMode, setAccessMode] = useState<"private" | "specific_users" | "recruiter" | "public">("private");
  const [containerName, setContainerName] = useState("");
  const [publicHost, setPublicHost] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadServices() {
    try {
      const res = await apiFetch<{
        services: ServiceRecord[];
        discovered_containers: DiscoveredContainer[];
      }>("/api/v1/admin/services");
      setServices(res.services);
      setContainers(res.discovered_containers || []);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
        return;
      }
      setError("Failed to load services");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadServices();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/api/v1/admin/services", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          type,
          access_mode: accessMode,
          container_name: containerName,
          public_host_or_path: publicHost,
        }),
      });
      setName("");
      setSlug("");
      setContainerName("");
      setPublicHost("");
      await loadServices();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to register service");
    }
  }

  async function toggleMaintenance(s: ServiceRecord) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/services/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({ maintenance_mode: !s.maintenance_mode }),
      });
      await loadServices();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to toggle Kill Switch");
    }
  }

  async function restartContainer(s: ServiceRecord) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/services/${s.id}/container/restart`, { method: "POST" });
      await loadServices();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Restart failed");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin</span>
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-primary">Services &amp; Docker Control</h1>
            <p className="text-xs text-muted">
              Level 1 &amp; 2 Ops: Service Registry, Access Policies, Kill Switch, Container Control &amp; Logs.
            </p>
          </div>
        </div>
      </header>

      {error && (
        <div className="mb-6 rounded-lg border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
          {error}
        </div>
      )}

      <section className="mb-8 rounded-xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <Plus className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-medium text-primary">Register New Project / Service</h2>
        </div>

        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slug) {
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
              }
            }}
            placeholder="Service Name (e.g. Grafana Monitor)"
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (e.g. grafana)"
            className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <select
            value={containerName}
            onChange={(e) => setContainerName(e.target.value)}
            className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Link Docker container (optional)...</option>
            {containers.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.state})
              </option>
            ))}
          </select>

          <select
            value={type}
            onChange={(e) => setType(e.target.value as "hosted_app" | "showcase")}
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none"
          >
            <option value="hosted_app">Hosted Micro-App</option>
            <option value="showcase">Portfolio Showcase</option>
          </select>

          <select
            value={accessMode}
            onChange={(e) =>
              setAccessMode(
                e.target.value as "private" | "specific_users" | "recruiter" | "public"
              )
            }
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none"
          >
            <option value="private">Private (Admin Only)</option>
            <option value="specific_users">Specific Users (ACL)</option>
            <option value="recruiter">Recruiter Pass</option>
            <option value="public">Public</option>
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              value={publicHost}
              onChange={(e) => setPublicHost(e.target.value)}
              placeholder="http://grafana.localhost"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              Register
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-elevated/60 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Service</th>
              <th className="px-4 py-3 font-medium">Container</th>
              <th className="px-4 py-3 font-medium">Live State</th>
              <th className="px-4 py-3 font-medium">Access Policy</th>
              <th className="px-4 py-3 font-medium">Kill Switch</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted">
                  Loading services...
                </td>
              </tr>
            ) : services.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted">
                  No services registered yet. Register a running container above to control it and view live logs.
                </td>
              </tr>
            ) : (
              services.map((s) => (
                <tr key={s.id} className="hover:bg-elevated/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-accent" />
                      <div>
                        <p className="text-xs font-medium text-primary">{s.name}</p>
                        <p className="font-mono text-[11px] text-muted">{s.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {s.container_name || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-xs ${
                        s.live_state === "running"
                          ? "text-healthy"
                          : s.live_state === "exited" || s.live_state === "not_found"
                          ? "text-critical"
                          : "text-muted"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          s.live_state === "running"
                            ? "bg-healthy"
                            : s.live_state === "exited" || s.live_state === "not_found"
                            ? "bg-critical"
                            : "bg-muted"
                        }`}
                      />
                      {s.live_state}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-info">
                      {s.access_mode}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleMaintenance(s)}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-[11px] ${
                        s.maintenance_mode
                          ? "border-warning/50 bg-warning/10 text-warning"
                          : "border-border bg-canvas text-muted hover:text-primary"
                      }`}
                    >
                      <Power className="h-3 w-3" />
                      {s.maintenance_mode ? "PAUSED" : "LIVE"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {s.container_name && (
                        <button
                          type="button"
                          onClick={() => restartContainer(s)}
                          className="inline-flex items-center gap-1 rounded border border-border bg-canvas px-2.5 py-1 text-xs text-muted hover:text-primary"
                          title="Restart container"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <Link
                        href={`/admin/services/${s.id}`}
                        className="inline-flex items-center gap-1 rounded border border-border bg-elevated px-2.5 py-1 text-xs text-primary hover:bg-border/60"
                      >
                        <Terminal className="h-3.5 w-3.5 text-accent" />
                        <span>Ops &amp; Logs</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
