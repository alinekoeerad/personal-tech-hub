"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Power, RotateCw, Server, Terminal } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { StatusPill, stateToVariant } from "@/components/ui/StatusPill";
import { useToast } from "@/components/ui/ToastProvider";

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
  const toast = useToast();
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [containers, setContainers] = useState<DiscoveredContainer[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<"hosted_app" | "showcase">("hosted_app");
  const [accessMode, setAccessMode] = useState<"private" | "specific_users" | "recruiter" | "public">("private");
  const [containerName, setContainerName] = useState("");
  const [publicHost, setPublicHost] = useState("");
  const [showCreate, setShowCreate] = useState(false);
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
      toast.error("Failed to load services");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadServices();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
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
      setShowCreate(false);
      toast.success("Service registered.");
      await loadServices();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to register service");
    }
  }

  async function toggleMaintenance(s: ServiceRecord) {
    try {
      await apiFetch(`/api/v1/admin/services/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({ maintenance_mode: !s.maintenance_mode }),
      });
      toast.info(`${s.name} ${!s.maintenance_mode ? "paused (Kill Switch)" : "resumed"}.`);
      await loadServices();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to toggle Kill Switch");
    }
  }

  async function restartContainer(s: ServiceRecord) {
    try {
      await apiFetch(`/api/v1/admin/services/${s.id}/container/restart`, { method: "POST" });
      toast.success(`Restarted ${s.container_name}.`);
      await loadServices();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Restart failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">
            Services &amp; Docker Control
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Service registry, access policies, Kill Switch, container controls, and live logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{showCreate ? "Close Form" : "Register Service"}</span>
        </button>
      </div>

      {showCreate && (
        <section className="glass-card rounded-2xl p-6">
          <h3 className="mb-4 text-sm font-semibold text-primary">Register New Project / Service</h3>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slug) {
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "")
                  );
                }
              }}
              placeholder="Service Name (e.g. LLM Lab)"
              className="input-field py-2 text-xs"
            />
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="slug (e.g. llm-lab)"
              className="input-field py-2 font-mono text-xs"
            />
            <select
              value={containerName}
              onChange={(e) => setContainerName(e.target.value)}
              className="input-field py-2 font-mono text-xs"
            >
              <option value="">-- Link Docker Container (Optional) --</option>
              {containers.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.state})
                </option>
              ))}
            </select>

            <select
              value={type}
              onChange={(e) => setType(e.target.value as "hosted_app" | "showcase")}
              className="input-field py-2 text-xs"
            >
              <option value="hosted_app">Hosted App</option>
              <option value="showcase">Showcase Project</option>
            </select>

            <select
              value={accessMode}
              onChange={(e) =>
                setAccessMode(
                  e.target.value as "private" | "specific_users" | "recruiter" | "public"
                )
              }
              className="input-field py-2 text-xs"
            >
              <option value="private">Private (Admin Only)</option>
              <option value="specific_users">Specific Users (ACL)</option>
              <option value="recruiter">Recruiter Pass</option>
              <option value="public">Public (Portfolio)</option>
            </select>

            <input
              type="text"
              value={publicHost}
              onChange={(e) => setPublicHost(e.target.value)}
              placeholder="Route path (e.g. /apps/llm-lab)"
              className="input-field py-2 font-mono text-xs"
            />

            <div className="sm:col-span-3 flex justify-end pt-1">
              <button
                type="submit"
                className="btn-press rounded-xl bg-accent px-5 py-2 text-xs font-medium text-white hover:bg-accent/90"
              >
                Create Service
              </button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass-card h-20 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Server className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium text-primary">No services registered</p>
          <p className="mt-1 text-xs text-muted">
            Click Register Service above to link a Docker container or showcase project.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {services.map((s) => (
            <div
              key={s.id}
              className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/admin/services/${s.id}`}
                    className="text-sm font-semibold text-primary transition hover:text-accent"
                  >
                    {s.name}
                  </Link>
                  <StatusPill
                    label={s.maintenance_mode ? "PAUSED" : s.live_state || "unlinked"}
                    variant={stateToVariant(s.live_state || "unlinked", s.maintenance_mode)}
                    pulse={s.live_state === "running" && !s.maintenance_mode}
                  />
                  <StatusPill label={s.access_mode} variant={stateToVariant(s.access_mode)} />
                </div>
                <p className="mt-1 font-mono text-[11px] text-muted">
                  /{s.slug}
                  {s.container_name ? ` · container: ${s.container_name}` : ""}
                  {s.public_host_or_path ? ` · ${s.public_host_or_path}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleMaintenance(s)}
                  className={`btn-press inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                    s.maintenance_mode
                      ? "border-healthy/30 bg-healthy/10 text-healthy hover:bg-healthy/20"
                      : "border-warning/30 bg-warning/10 text-warning hover:bg-warning/20"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{s.maintenance_mode ? "Resume" : "Pause"}</span>
                </button>

                {s.container_name && (
                  <button
                    type="button"
                    onClick={() => restartContainer(s)}
                    className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-muted hover:text-primary"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Restart</span>
                  </button>
                )}

                <Link
                  href={`/admin/services/${s.id}`}
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/15 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Manage</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
