"use client";

import { useCallback, useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ExternalLink,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCw,
  ScrollText,
  Server,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/Drawer";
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
  description: string;
  type: "showcase" | "hosted_app";
  access_mode: "public" | "recruiter" | "specific_users" | "private";
  container_name: string;
  public_host_or_path: string;
  maintenance_mode: boolean;
  github_url: string;
  show_in_portfolio: boolean;
  live_state: string;
  live_status: string;
}

export default function AdminServicesPage() {
  const router = useRouter();
  const toast = useToast();
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [containers, setContainers] = useState<DiscoveredContainer[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Drawer state
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<"hosted_app" | "showcase">("hosted_app");
  const [accessMode, setAccessMode] = useState<
    "private" | "specific_users" | "recruiter" | "public"
  >("private");
  const [containerName, setContainerName] = useState("");
  const [publicHost, setPublicHost] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [showInPortfolio, setShowInPortfolio] = useState(true);
  const [autoImportReadme, setAutoImportReadme] = useState(true);

  // Edit Drawer state
  const [editTarget, setEditTarget] = useState<ServiceRecord | null>(null);
  const [editAccessMode, setEditAccessMode] = useState<
    "private" | "specific_users" | "recruiter" | "public"
  >("private");
  const [editContainerName, setEditContainerName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editGithubUrl, setEditGithubUrl] = useState("");
  const [editShowInPortfolio, setEditShowInPortfolio] = useState(false);

  // Kill Switch confirmation
  const [killTarget, setKillTarget] = useState<ServiceRecord | null>(null);

  // Live Logs Drawer state
  const [logsTarget, setLogsTarget] = useState<ServiceRecord | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [logFilter, setLogFilter] = useState("");
  const [autoRefreshLogs, setAutoRefreshLogs] = useState(true);

  const loadServices = useCallback(async () => {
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
  }, [router, toast]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const loadLogsForTarget = useCallback(async (serviceId: string) => {
    try {
      const res = await apiFetch<{ lines: string[] }>(
        `/api/v1/admin/services/${serviceId}/logs?tail=150`
      );
      setLogs(res.lines || []);
    } catch {
      setLogs([]);
    }
  }, []);

  useEffect(() => {
    if (!logsTarget) {
      setLogs([]);
      setLogFilter("");
      return;
    }
    loadLogsForTarget(logsTarget.id);
    if (!autoRefreshLogs) return;
    const id = setInterval(() => loadLogsForTarget(logsTarget.id), 3000);
    return () => clearInterval(id);
  }, [logsTarget, autoRefreshLogs, loadLogsForTarget]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      const created = await apiFetch<{ id: string; slug: string }>("/api/v1/admin/services", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          type,
          access_mode: accessMode,
          container_name: containerName,
          public_host_or_path: publicHost,
          github_url: githubUrl,
          show_in_portfolio: showInPortfolio,
        }),
      });
      if (autoImportReadme && githubUrl.trim() && created?.id) {
        try {
          await apiFetch(`/api/v1/admin/content/projects/${created.id}/import-github`, {
            method: "POST",
            body: JSON.stringify({ github_url: githubUrl.trim() }),
          });
          toast.success("Service registered & GitHub README imported.");
        } catch (impErr) {
          toast.info(
            `Service registered, but GitHub import failed: ${
              impErr instanceof ApiError ? impErr.message : "check URL"
            }`
          );
        }
      } else {
        toast.success("Service registered.");
      }
      setName("");
      setSlug("");
      setContainerName("");
      setPublicHost("");
      setGithubUrl("");
      setShowInPortfolio(true);
      setAutoImportReadme(true);
      setCreateOpen(false);
      await loadServices();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to register service");
    }
  }

  function openEditDrawer(s: ServiceRecord) {
    setEditTarget(s);
    setEditAccessMode(s.access_mode);
    setEditContainerName(s.container_name || "");
    setEditDescription(s.description || "");
    setEditGithubUrl(s.github_url || "");
    setEditShowInPortfolio(Boolean(s.show_in_portfolio));
  }

  async function handleEditSave(e: FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    try {
      await apiFetch(`/api/v1/admin/services/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          access_mode: editAccessMode,
          container_name: editContainerName,
          description: editDescription,
          github_url: editGithubUrl,
          show_in_portfolio: editShowInPortfolio,
        }),
      });
      toast.success(`Updated ${editTarget.name}.`);
      setEditTarget(null);
      await loadServices();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update service");
    }
  }

  async function confirmKillSwitch() {
    if (!killTarget) return;
    try {
      await apiFetch(`/api/v1/admin/services/${killTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ maintenance_mode: !killTarget.maintenance_mode }),
      });
      toast.info(
        `${killTarget.name} ${!killTarget.maintenance_mode ? "paused (Kill Switch)" : "resumed"}.`
      );
      setKillTarget(null);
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

  const filteredLogs = logFilter
    ? logs.filter((line) => line.toLowerCase().includes(logFilter.toLowerCase()))
    : logs;

  function logLineClass(line: string): string {
    const u = line.toUpperCase();
    if (u.includes("ERROR") || u.includes("FATAL") || u.includes("PANIC")) return "text-critical";
    if (u.includes("WARN")) return "text-warning";
    return "text-primary/90";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">
            Services &amp; Docker Control
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Manage registered micro-apps, access policies, container restarts, Kill Switches, and
            live logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Register Service</span>
        </button>
      </div>

      {loading ? (
        <div className="admin-card h-56 animate-pulse rounded-2xl" />
      ) : services.length === 0 ? (
        <div className="admin-card rounded-2xl p-10 text-center">
          <Server className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium text-primary">No services registered</p>
          <p className="mt-1 text-xs text-muted">
            Click Register Service to link a Docker container or showcase project.
          </p>
        </div>
      ) : (
        <section className="admin-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-elevated/70 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Container</th>
                  <th className="px-4 py-3 font-medium">Policy</th>
                  <th className="px-4 py-3 font-medium">State</th>
                  <th className="px-4 py-3 text-right font-medium">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {services.map((s) => (
                  <tr key={s.id} className="transition hover:bg-elevated/40">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/admin/services/${s.id}`}
                        className="font-semibold text-primary transition hover:text-accent"
                      >
                        {s.name}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-muted">
                        /{s.slug}
                        {s.public_host_or_path ? ` · ${s.public_host_or_path}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-muted">
                      {s.container_name || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill label={s.access_mode} variant={stateToVariant(s.access_mode)} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill
                        label={s.maintenance_mode ? "PAUSED" : s.live_state || "unlinked"}
                        variant={stateToVariant(s.live_state || "unlinked", s.maintenance_mode)}
                        pulse={s.live_state === "running" && !s.maintenance_mode}
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {s.container_name && (
                          <>
                            <button
                              type="button"
                              onClick={() => restartContainer(s)}
                              className="btn-press inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-primary hover:bg-elevated"
                              title="Restart container"
                            >
                              <RotateCw className="h-3 w-3" />
                              <span>Restart</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setLogsTarget(s)}
                              className="btn-press inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-primary hover:bg-elevated"
                              title="View live logs"
                            >
                              <ScrollText className="h-3 w-3 text-info" />
                              <span>Logs</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setKillTarget(s)}
                          className={`btn-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                            s.maintenance_mode
                              ? "border-healthy/30 bg-healthy/10 text-healthy hover:bg-healthy/20"
                              : "border-warning/30 bg-warning/10 text-warning hover:bg-warning/20"
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{s.maintenance_mode ? "Resume" : "Kill Switch"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDrawer(s)}
                          className="btn-press inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-muted hover:text-primary"
                          title="Edit service"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <Link
                          href={`/admin/services/${s.id}`}
                          className="btn-press inline-flex items-center gap-1 rounded-lg border border-accent/30 bg-accent/15 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/25"
                          title="Open full workspace (Secrets & Quotas)"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Register Service Drawer */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New Service"
        subtitle="Link a Docker container or portfolio showcase project"
      >
        <form id="create-service-form" onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Service Name</label>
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
              placeholder="e.g. LLM Lab"
              className="input-field py-2 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Slug</label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="llm-lab"
              className="input-field py-2 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">
              Docker Container (Optional)
            </label>
            <select
              value={containerName}
              onChange={(e) => setContainerName(e.target.value)}
              className="input-field py-2 font-mono text-xs"
            >
              <option value="">-- Unlinked --</option>
              {containers.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.state})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as "hosted_app" | "showcase")}
                className="input-field py-2 text-xs"
              >
                <option value="hosted_app">Hosted App</option>
                <option value="showcase">Showcase Project</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted">Access Mode</label>
              <select
                value={accessMode}
                onChange={(e) =>
                  setAccessMode(
                    e.target.value as "private" | "specific_users" | "recruiter" | "public"
                  )
                }
                className="input-field py-2 text-xs"
              >
                <option value="private">Private (Admin)</option>
                <option value="specific_users">Specific Users</option>
                <option value="recruiter">Recruiter Pass</option>
                <option value="public">Public</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Route Path / URL</label>
            <input
              type="text"
              value={publicHost}
              onChange={(e) => setPublicHost(e.target.value)}
              placeholder="/apps/llm-lab"
              className="input-field py-2 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">
              GitHub Repository URL (Optional)
            </label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/username/repo"
              className="input-field py-2 font-mono text-xs"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3">
            <label className="flex items-center gap-2 text-xs text-primary">
              <input
                type="checkbox"
                checked={showInPortfolio}
                onChange={(e) => setShowInPortfolio(e.target.checked)}
              />
              <span>Show project page in Public Portfolio</span>
            </label>
            {githubUrl.trim() && (
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={autoImportReadme}
                  onChange={(e) => setAutoImportReadme(e.target.checked)}
                />
                <span>Auto-import README &amp; Tech Stack from GitHub</span>
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-press rounded-xl border border-border bg-canvas px-4 py-2 text-xs text-muted hover:text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Create Service
            </button>
          </div>
        </form>
      </Drawer>

      {/* Edit Service Drawer */}
      <Drawer
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit ${editTarget?.name || "Service"}`}
        subtitle={editTarget ? `/${editTarget.slug}` : undefined}
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Access Policy</label>
            <select
              value={editAccessMode}
              onChange={(e) =>
                setEditAccessMode(
                  e.target.value as "private" | "specific_users" | "recruiter" | "public"
                )
              }
              className="input-field py-2 text-xs"
            >
              <option value="private">Private (Admin Only)</option>
              <option value="specific_users">Specific Users (ACL)</option>
              <option value="recruiter">Recruiter Pass + Specific Users</option>
              <option value="public">Public (Showcase)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Linked Container</label>
            <select
              value={editContainerName}
              onChange={(e) => setEditContainerName(e.target.value)}
              className="input-field py-2 font-mono text-xs"
            >
              <option value="">-- Unlinked --</option>
              {containers.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.state})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">GitHub Repository URL</label>
            <input
              type="url"
              value={editGithubUrl}
              onChange={(e) => setEditGithubUrl(e.target.value)}
              placeholder="https://github.com/username/repo"
              className="input-field py-2 font-mono text-xs"
            />
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-border bg-canvas/60 p-3 text-xs text-primary">
            <input
              type="checkbox"
              checked={editShowInPortfolio}
              onChange={(e) => setEditShowInPortfolio(e.target.checked)}
            />
            <span>Show project page in Public Portfolio</span>
          </label>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Description</label>
            <textarea
              rows={4}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="input-field py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editTarget && (
              <Link
                href={`/admin/services/${editTarget.id}`}
                className="font-mono text-[11px] text-accent hover:underline"
              >
                Open Secrets &amp; AI Quotas &rarr;
              </Link>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="btn-press rounded-xl border border-border bg-canvas px-4 py-2 text-xs text-muted hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </Drawer>

      {/* Live Logs Drawer */}
      <Drawer
        open={Boolean(logsTarget)}
        onClose={() => setLogsTarget(null)}
        title={`Live Logs — ${logsTarget?.name || ""}`}
        subtitle={logsTarget?.container_name || "No container"}
        widthClass="max-w-2xl"
      >
        <div className="flex h-full flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              placeholder="Filter logs (ERROR, POST, 500...)"
              className="input-field w-56 py-1.5 font-mono text-xs"
            />
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={autoRefreshLogs}
                  onChange={(e) => setAutoRefreshLogs(e.target.checked)}
                />
                Auto-refresh (3s)
              </label>
              <button
                type="button"
                onClick={() => logsTarget && loadLogsForTarget(logsTarget.id)}
                className="btn-press inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs text-primary hover:bg-elevated"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <pre className="flex-1 overflow-auto rounded-xl border border-border bg-[var(--code-bg)] p-4 font-mono text-xs leading-relaxed text-primary">
            {filteredLogs.length === 0 ? (
              <span className="text-muted">No container logs available.</span>
            ) : (
              filteredLogs.map((line, i) => (
                <div key={i} className={`whitespace-pre-wrap break-all ${logLineClass(line)}`}>
                  {line}
                </div>
              ))
            )}
          </pre>
        </div>
      </Drawer>

      {/* Kill Switch Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(killTarget)}
        title={killTarget?.maintenance_mode ? "Resume service?" : "Activate Kill Switch?"}
        description={
          killTarget?.maintenance_mode
            ? `"${killTarget.name}" will immediately accept incoming traffic again.`
            : `"${killTarget?.name || ""}" will enter maintenance mode and block all non-admin requests.`
        }
        confirmLabel={killTarget?.maintenance_mode ? "Resume Service" : "Activate Kill Switch"}
        variant={killTarget?.maintenance_mode ? "primary" : "danger"}
        onConfirm={confirmKillSwitch}
        onCancel={() => setKillTarget(null)}
      />
    </div>
  );
}
