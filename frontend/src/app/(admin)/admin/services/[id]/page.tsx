"use client";

import { useEffect, useState, FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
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

export default function ServiceDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const serviceId = params.id;

  const [service, setService] = useState<ServiceDetail | null>(null);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [tab, setTab] = useState<"logs" | "acl" | "quotas" | "secrets" | "overview">("logs");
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

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setError("Failed to load service details");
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
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch(`/api/v1/admin/services/${serviceId}/container/${action}`, { method: "POST" });
      await loadService();
      await loadLogs();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to ${action} container`);
    }
  }

  async function handleRedeploy() {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ image: string }>(`/api/v1/admin/services/${serviceId}/redeploy`, {
        method: "POST",
      });
      setStatusMsg(`Pulled and restarted ${res.image}`);
      await loadService();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Redeploy failed");
    }
  }

  async function toggleMaintenance() {
    if (!service) return;
    setError(null);
    await apiFetch(`/api/v1/admin/services/${serviceId}`, {
      method: "PATCH",
      body: JSON.stringify({ maintenance_mode: !service.maintenance_mode }),
    });
    await loadService();
  }

  async function updateAccessMode(mode: string) {
    await apiFetch(`/api/v1/admin/services/${serviceId}`, {
      method: "PATCH",
      body: JSON.stringify({ access_mode: mode }),
    });
    await loadService();
  }

  async function grantACL() {
    if (!selectedUserId) return;
    await apiFetch(`/api/v1/admin/services/${serviceId}/acl`, {
      method: "POST",
      body: JSON.stringify({ user_id: selectedUserId, permission: "execute" }),
    });
    setSelectedUserId("");
    await loadService();
  }

  async function revokeACL(userId: string) {
    await apiFetch(`/api/v1/admin/services/${serviceId}/acl/${userId}`, { method: "DELETE" });
    await loadService();
  }

  async function saveSecret(e: FormEvent) {
    e.preventDefault();
    setError(null);
    await apiFetch(`/api/v1/admin/services/${serviceId}/secrets`, {
      method: "PUT",
      body: JSON.stringify({ env_key: envKey, value: envVal }),
    });
    setEnvKey("");
    setEnvVal("");
    await loadService();
  }

  async function deleteSecret(key: string) {
    await apiFetch(`/api/v1/admin/services/${serviceId}/secrets/${key}`, { method: "DELETE" });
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
    await loadService();
  }

  async function deleteService() {
    await apiFetch(`/api/v1/admin/services/${serviceId}`, { method: "DELETE" });
    router.push("/admin/services");
  }

  const filteredLogs = filter
    ? logs.filter((line) => line.toLowerCase().includes(filter.toLowerCase()))
    : logs;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/services"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Services</span>
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold text-primary">
                {service ? service.name : "Loading..."}
              </h1>
              {service && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${
                    service.live_state === "running"
                      ? "border-healthy/40 bg-healthy/10 text-healthy"
                      : "border-border bg-surface text-muted"
                  }`}
                >
                  {service.live_state}
                </span>
              )}
            </div>
            <p className="font-mono text-xs text-muted">
              {service ? `${service.container_name || "No container"} · ${service.live_status}` : ""}
            </p>
          </div>
        </div>

        {service && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleMaintenance}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs ${
                service.maintenance_mode
                  ? "border-warning/50 bg-warning/10 text-warning"
                  : "border-border bg-surface text-muted hover:text-primary"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>Kill Switch: {service.maintenance_mode ? "ON" : "OFF"}</span>
            </button>

            {service.container_name && (
              <>
                <button
                  type="button"
                  onClick={() => runContainerAction("start")}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-healthy hover:bg-elevated"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start</span>
                </button>
                <button
                  type="button"
                  onClick={() => runContainerAction("restart")}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-primary hover:bg-elevated"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={() => runContainerAction("stop")}
                  className="inline-flex items-center gap-1 rounded-lg border border-critical/40 bg-critical/10 px-3 py-1.5 text-xs text-critical hover:bg-critical/20"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop</span>
                </button>
                <button
                  type="button"
                  onClick={handleRedeploy}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  <Rocket className="h-3.5 w-3.5" />
                  <span>Pull &amp; Redeploy</span>
                </button>
              </>
            )}
          </div>
        )}
      </header>

      {statusMsg && (
        <div className="mb-5 rounded-lg border border-healthy/40 bg-healthy/10 px-4 py-2.5 text-xs text-healthy">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="mb-5 rounded-lg border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
          {error}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            ["logs", "Live Logs"],
            ["acl", "Access & ACL"],
            ["quotas", "AI Quotas"],
            ["secrets", "Env & Secrets"],
            ["overview", "Overview"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              tab === key ? "bg-elevated text-primary" : "text-muted hover:bg-surface hover:text-primary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "logs" && (
        <section className="rounded-xl border border-border bg-surface p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter log lines..."
              className="w-full max-w-xs rounded-lg border border-border bg-canvas px-3 py-1.5 font-mono text-xs text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs ${
                  autoRefresh
                    ? "border-healthy/40 bg-healthy/10 text-healthy"
                    : "border-border bg-canvas text-muted"
                }`}
              >
                Auto-refresh: {autoRefresh ? "ON (3s)" : "PAUSED"}
              </button>
              <button
                type="button"
                onClick={loadLogs}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs text-muted hover:text-primary"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="max-h-[460px] overflow-auto rounded-lg border border-border bg-canvas p-4 font-mono text-xs leading-relaxed text-primary">
            {!service?.container_name ? (
              <p className="text-muted">No Docker container is linked to this service.</p>
            ) : filteredLogs.length === 0 ? (
              <p className="text-muted">No matching log lines.</p>
            ) : (
              filteredLogs.map((line, idx) => (
                <div key={idx} className="whitespace-pre-wrap break-all py-0.5">
                  {line}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {tab === "acl" && service && (
        <section className="space-y-6 rounded-xl border border-border bg-surface p-6">
          <div>
            <label className="mb-2 block text-xs font-medium text-muted">Access Mode</label>
            <select
              value={service.access_mode}
              onChange={(e) => updateAccessMode(e.target.value)}
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value="private">Private (Admin Only)</option>
              <option value="specific_users">Specific Users (ACL)</option>
              <option value="recruiter">Recruiter Pass</option>
              <option value="public">Public</option>
            </select>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-medium text-muted">Granted Users</h3>
            <div className="mb-4 flex flex-wrap gap-2">
              {service.acl.length === 0 ? (
                <span className="text-xs text-muted">No specific users granted yet.</span>
              ) : (
                service.acl.map((entry) => (
                  <span
                    key={entry.user_id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1 font-mono text-xs text-info"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {entry.email}
                    <button
                      type="button"
                      onClick={() => revokeACL(entry.user_id)}
                      className="text-muted hover:text-critical"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {users.length > 0 && (
              <div className="flex gap-2">
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:outline-none"
                >
                  <option value="">Select user...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={grantACL}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
                >
                  Grant Access
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "quotas" && (
        <section className="space-y-5 rounded-xl border border-border bg-surface p-6">
          <form onSubmit={saveQuota} className="grid gap-3 sm:grid-cols-3">
            <select
              value={quotaRole}
              onChange={(e) => setQuotaRole(e.target.value as "user" | "recruiter")}
              className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary focus:outline-none"
            >
              <option value="recruiter">Recruiter Pass</option>
              <option value="user">Authorized User</option>
            </select>
            <input
              type="number"
              min={1}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(parseInt(e.target.value || "50", 10))}
              placeholder="Daily request limit"
              className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              Save AI Quota
            </button>
          </form>

          <div className="space-y-2">
            {quotas.map((q) => (
              <div
                key={q.subject_type}
                className="flex items-center justify-between rounded-lg border border-border bg-canvas px-4 py-2.5 font-mono text-xs"
              >
                <span className="text-info">{q.subject_type}</span>
                <span className="text-primary">{q.daily_request_limit} requests / day</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "secrets" && (
        <section className="space-y-5 rounded-xl border border-border bg-surface p-6">
          <p className="text-xs text-muted">
            Values are encrypted with AES-256-GCM in PostgreSQL and never displayed in plaintext.
          </p>
          <form onSubmit={saveSecret} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={envKey}
              onChange={(e) => setEnvKey(e.target.value)}
              placeholder="OPENAI_API_KEY"
              className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:outline-none"
            />
            <input
              type="password"
              required
              value={envVal}
              onChange={(e) => setEnvVal(e.target.value)}
              placeholder="Secret value"
              className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              Encrypt &amp; Save
            </button>
          </form>

          <div className="space-y-2">
            {secrets.map((s) => (
              <div
                key={s.env_key}
                className="flex items-center justify-between rounded-lg border border-border bg-canvas px-4 py-2.5 font-mono text-xs"
              >
                <span className="text-primary">{s.env_key} = ••••••••</span>
                <button
                  type="button"
                  onClick={() => deleteSecret(s.env_key)}
                  className="text-critical hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "overview" && service && (
        <section className="space-y-4 rounded-xl border border-border bg-surface p-6 text-xs">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-muted">Slug</p>
              <p className="mt-1 font-mono text-primary">{service.slug}</p>
            </div>
            <div>
              <p className="text-muted">Public Host / Path</p>
              <p className="mt-1 font-mono text-primary">{service.public_host_or_path || "—"}</p>
            </div>
            <div>
              <p className="text-muted">Type</p>
              <p className="mt-1 font-mono text-primary">{service.type}</p>
            </div>
            <div>
              <p className="text-muted">Linked Container</p>
              <p className="mt-1 font-mono text-primary">{service.container_name || "—"}</p>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={deleteService}
              className="inline-flex items-center gap-1.5 rounded-lg border border-critical/40 bg-critical/10 px-3.5 py-2 text-xs font-medium text-critical hover:bg-critical/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Service Registration</span>
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
