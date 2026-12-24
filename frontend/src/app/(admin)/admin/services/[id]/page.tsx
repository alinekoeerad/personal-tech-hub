"use client";

import { useEffect, useState, FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Copy,
  Play,
  Power,
  RefreshCw,
  Rocket,
  RotateCw,
  Square,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { StatusPill, stateToVariant } from "@/components/ui/StatusPill";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface ACLEntry {
  user_id: string;
  email: string;
  permission: string;
}

interface ServiceDetail {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: string;
  access_mode: string;
  internal_url: string;
  public_host_or_path: string;
  container_name: string;
  maintenance_mode: boolean;
  github_url: string;
  live_state: string;
  live_status: string;
  acl: ACLEntry[];
}

interface UserOption {
  id: string;
  email: string;
  role: string;
}

interface SecretMeta {
  env_key: string;
  updated_at: string;
}

interface QuotaRule {
  subject_type: string;
  rpm_limit: number;
  daily_request_limit: number;
  daily_token_limit: number;
}

const tabs = [
  { key: "logs", label: "Live Logs" },
  { key: "acl", label: "Access Control" },
  { key: "quotas", label: "AI Quotas" },
  { key: "secrets", label: "Secrets Vault" },
  { key: "overview", label: "Settings" },
] as const;

export default function ServiceDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const serviceId = params.id;

  const [service, setService] = useState<ServiceDetail | null>(null);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("logs");
  const [logs, setLogs] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState("");

  const [secrets, setSecrets] = useState<SecretMeta[]>([]);
  const [envKey, setEnvKey] = useState("");
  const [envVal, setEnvVal] = useState("");

  const [quotas, setQuotas] = useState<QuotaRule[]>([]);
  const [quotaRole, setQuotaRole] = useState<"user" | "recruiter">("recruiter");
  const [dailyLimit, setDailyLimit] = useState(50);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  async function loadService() {
    try {
      const [svcRes, usrRes, secRes, qRes] = await Promise.all([
        apiFetch<{ service: ServiceDetail }>(`/api/v1/admin/services/${serviceId}`),
        apiFetch<{ users: UserOption[] }>("/api/v1/admin/users"),
        apiFetch<{ secrets: SecretMeta[] }>(`/api/v1/admin/services/${serviceId}/secrets`),
        apiFetch<{ quotas: QuotaRule[] }>(`/api/v1/admin/services/${serviceId}/quotas`),
      ]);
      setService(svcRes.service);
      setUsers(usrRes.users.filter((u) => u.role !== "admin"));
      setSecrets(secRes.secrets);
      setQuotas(qRes.quotas);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
        return;
      }
      toast.error("Failed to load service details");
    }
  }

  async function loadLogs() {
    try {
      const res = await apiFetch<{ lines: string[] }>(
        `/api/v1/admin/services/${serviceId}/logs?tail=150`
      );
      setLogs(res.lines || []);
    } catch {
      // Container may be unlinked or stopped.
    }
  }

  useEffect(() => {
    loadService();
  }, [serviceId]);

  useEffect(() => {
    if (!service?.container_name) return;
    loadLogs();
    if (!autoRefresh) return;
    const id = setInterval(loadLogs, 3000);
    return () => clearInterval(id);
  }, [service?.container_name, autoRefresh, serviceId]);

  async function runContainerAction(action: "start" | "stop" | "restart") {
    try {
      await apiFetch(`/api/v1/admin/services/${serviceId}/container/${action}`, { method: "POST" });
      toast.success(`Container ${action} executed.`);
      await loadService();
      await loadLogs();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : `Failed to ${action} container`);
    }
  }

  async function handleRedeploy() {
    try {
      const res = await apiFetch<{ image: string }>(`/api/v1/admin/services/${serviceId}/redeploy`, {
        method: "POST",
      });
      toast.success(`Pulled and restarted ${res.image}.`);
      await loadService();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Redeploy failed");
    }
  }

  async function toggleMaintenance() {
    if (!service) return;
    await apiFetch(`/api/v1/admin/services/${serviceId}`, {
      method: "PATCH",
      body: JSON.stringify({ maintenance_mode: !service.maintenance_mode }),
    });
    toast.info(`Kill Switch ${!service.maintenance_mode ? "activated" : "cleared"}.`);
    await loadService();
  }

  async function updateAccessMode(mode: string) {
    await apiFetch(`/api/v1/admin/services/${serviceId}`, {
      method: "PATCH",
      body: JSON.stringify({ access_mode: mode }),
    });
    toast.success(`Access policy set to ${mode}.`);
    await loadService();
  }

  async function grantACL() {
    if (!selectedUserId) return;
    await apiFetch(`/api/v1/admin/services/${serviceId}/acl`, {
      method: "POST",
      body: JSON.stringify({ user_id: selectedUserId, permission: "execute" }),
    });
    setSelectedUserId("");
    toast.success("User granted service access.");
    await loadService();
  }

  async function revokeACL(userId: string) {
    await apiFetch(`/api/v1/admin/services/${serviceId}/acl/${userId}`, { method: "DELETE" });
    toast.info("User access revoked.");
    await loadService();
  }

  async function saveSecret(e: FormEvent) {
    e.preventDefault();
    await apiFetch(`/api/v1/admin/services/${serviceId}/secrets`, {
      method: "PUT",
      body: JSON.stringify({ env_key: envKey, value: envVal }),
    });
    setEnvKey("");
    setEnvVal("");
    toast.success("Encrypted secret stored.");
    await loadService();
  }

  async function deleteSecret(key: string) {
    await apiFetch(`/api/v1/admin/services/${serviceId}/secrets/${key}`, { method: "DELETE" });
    toast.info(`Deleted secret ${key}.`);
    await loadService();
  }

  async function saveQuota(e: FormEvent) {
    e.preventDefault();
    await apiFetch(`/api/v1/admin/services/${serviceId}/quotas`, {
      method: "POST",
      body: JSON.stringify({
        subject_type: quotaRole,
        daily_request_limit: dailyLimit,
        rpm_limit: 10,
        daily_token_limit: 100000,
      }),
    });
    toast.success("AI quota saved.");
    await loadService();
  }

  async function deleteService() {
    await apiFetch(`/api/v1/admin/services/${serviceId}`, { method: "DELETE" });
    toast.success("Service deleted.");
    router.push("/admin/services");
  }

  const filteredLogs = filter
    ? logs.filter((line) => line.toLowerCase().includes(filter.toLowerCase()))
    : logs;

  function logLineClass(line: string): string {
    const u = line.toUpperCase();
    if (u.includes("ERROR") || u.includes("FATAL") || u.includes("PANIC")) return "text-critical";
    if (u.includes("WARN")) return "text-warning";
    return "text-primary/90";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/services"
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Services</span>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold tracking-tight text-primary">
                {service ? service.name : "Loading..."}
              </h2>
              {service && (
                <StatusPill
                  label={service.maintenance_mode ? "PAUSED" : service.live_state || "unlinked"}
                  variant={stateToVariant(service.live_state || "unlinked", service.maintenance_mode)}
                  pulse={service.live_state === "running" && !service.maintenance_mode}
                />
              )}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-muted">
              {service
                ? `${service.container_name || "No container"} · ${service.live_status || service.slug}`
                : ""}
            </p>
          </div>
        </div>

        {service && (
          <div className="flex flex-wrap items-center gap-2">
            {service.container_name && (
              <>
                <button
                  type="button"
                  onClick={() => runContainerAction("start")}
                  className="btn-press inline-flex items-center gap-1 rounded-xl border border-healthy/30 bg-healthy/10 px-3 py-1.5 text-xs font-medium text-healthy hover:bg-healthy/20"
                >
                  <Play className="h-3.5 w-3.5" /> Start
                </button>
                <button
                  type="button"
                  onClick={() => runContainerAction("stop")}
                  className="btn-press inline-flex items-center gap-1 rounded-xl border border-critical/30 bg-critical/10 px-3 py-1.5 text-xs font-medium text-critical hover:bg-critical/20"
                >
                  <Square className="h-3.5 w-3.5" /> Stop
                </button>
                <button
                  type="button"
                  onClick={() => runContainerAction("restart")}
                  className="btn-press inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-primary hover:bg-white/[0.08]"
                >
                  <RotateCw className="h-3.5 w-3.5" /> Restart
                </button>
                <button
                  type="button"
                  onClick={handleRedeploy}
                  className="btn-press inline-flex items-center gap-1 rounded-xl border border-accent/30 bg-accent/15 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/25"
                >
                  <Rocket className="h-3.5 w-3.5" /> Pull &amp; Redeploy
                </button>
              </>
            )}
            <button
              type="button"
              onClick={toggleMaintenance}
              className="btn-press inline-flex items-center gap-1 rounded-xl border border-warning/30 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning hover:bg-warning/20"
            >
              <Power className="h-3.5 w-3.5" />
              <span>{service.maintenance_mode ? "Resume" : "Kill Switch"}</span>
            </button>
          </div>
        )}
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.07] bg-surface/80 p-1">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`relative rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                active ? "text-primary" : "text-muted hover:text-primary"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="service-tab-pill"
                  transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.08]"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "logs" && (
        <section className="admin-card overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter logs (ERROR, POST, 500...)"
              className="input-field w-72 py-1.5 font-mono text-xs"
            />
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                />
                Auto-refresh (3s)
              </label>
              <button
                type="button"
                onClick={loadLogs}
                className="btn-press inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-primary hover:bg-white/[0.08]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
          </div>

          <pre className="h-[460px] overflow-auto bg-[var(--code-bg)] p-4 font-mono text-xs leading-relaxed text-primary">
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
        </section>
      )}

      {tab === "acl" && service && (
        <section className="admin-card space-y-6 rounded-2xl p-6">
          <div>
            <label className="mb-2 block text-xs font-medium text-muted">Access Policy</label>
            <select
              value={service.access_mode}
              onChange={(e) => updateAccessMode(e.target.value)}
              className="input-field max-w-xs py-2 text-xs"
            >
              <option value="private">Private (Admin Only)</option>
              <option value="specific_users">Specific Users (ACL)</option>
              <option value="recruiter">Recruiter Pass + Specific Users</option>
              <option value="public">Public (Showcase)</option>
            </select>
          </div>

          <div className="border-t border-white/[0.07] pt-5">
            <h3 className="mb-3 text-xs font-semibold text-primary">Allowed Users</h3>
            <div className="mb-4 flex flex-wrap gap-2">
              {service.acl.length === 0 ? (
                <span className="text-xs text-muted">No individual users assigned.</span>
              ) : (
                service.acl.map((a) => (
                  <span
                    key={a.user_id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-canvas px-3 py-1 font-mono text-xs"
                  >
                    {a.email}
                    <button
                      type="button"
                      onClick={() => revokeACL(a.user_id)}
                      className="text-muted hover:text-critical"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {users.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="input-field max-w-xs py-2 text-xs"
                >
                  <option value="">Select user to grant...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={grantACL}
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Grant Access
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "quotas" && (
        <section className="admin-card space-y-6 rounded-2xl p-6">
          <form onSubmit={saveQuota} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-muted">Role</label>
              <select
                value={quotaRole}
                onChange={(e) => setQuotaRole(e.target.value as "user" | "recruiter")}
                className="input-field py-2 text-xs"
              >
                <option value="recruiter">Recruiter Pass</option>
                <option value="user">Authenticated User</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Daily Requests</label>
              <input
                type="number"
                min={1}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(Number(e.target.value))}
                className="input-field w-32 py-2 font-mono text-xs"
              />
            </div>
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Save AI Quota
            </button>
          </form>

          <div className="space-y-2">
            {quotas.map((q) => (
              <div
                key={q.subject_type}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-2.5 font-mono text-xs"
              >
                <span className="text-primary">{q.subject_type}</span>
                <span className="text-muted tabular-nums">
                  {q.daily_request_limit} req/day · {q.rpm_limit} rpm
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "secrets" && (
        <section className="admin-card space-y-6 rounded-2xl p-6">
          <form onSubmit={saveSecret} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={envKey}
              onChange={(e) => setEnvKey(e.target.value.toUpperCase())}
              placeholder="OPENAI_API_KEY"
              className="input-field py-2 font-mono text-xs"
            />
            <input
              type="password"
              required
              value={envVal}
              onChange={(e) => setEnvVal(e.target.value)}
              placeholder="Secret value (encrypted at rest)"
              className="input-field py-2 text-xs"
            />
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Save Encrypted Secret
            </button>
          </form>

          <div className="space-y-2">
            {secrets.map((s) => (
              <div
                key={s.env_key}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-2.5 text-xs"
              >
                <span className="font-mono text-primary">{s.env_key}</span>
                <button
                  type="button"
                  onClick={() => deleteSecret(s.env_key)}
                  className="text-muted transition hover:text-critical"
                  aria-label={`Delete ${s.env_key}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "overview" && service && (
        <section className="admin-card space-y-5 rounded-2xl p-6">
          <div className="space-y-2 font-mono text-xs text-muted">
            <p>Slug: {service.slug}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span>Route: {service.public_host_or_path || `/apps/${service.slug}`}</span>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}${
                    service.public_host_or_path || `/apps/${service.slug}`
                  }`;
                  navigator.clipboard.writeText(url);
                  toast.success("Service URL copied.");
                }}
                className="btn-press inline-flex items-center gap-1 rounded-lg border border-white/10 bg-canvas px-2 py-0.5 text-[11px] text-primary"
              >
                <Copy className="h-3 w-3" /> Copy URL
              </button>
            </div>
            <p>Internal URL: {service.internal_url || "N/A"}</p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-critical/30 bg-critical/10 px-4 py-2 text-xs font-medium text-critical hover:bg-critical/20"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete Service
          </button>
        </section>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete service?"
        description={`"${service?.name || ""}" will be removed from the registry along with its ACLs, secrets, and AI quotas.`}
        confirmLabel="Delete Service"
        onConfirm={deleteService}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
