"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { StatusPill } from "@/components/ui/StatusPill";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface UserSummary {
  id: string;
  email: string;
  role: "admin" | "user";
  totp_enabled: boolean;
  is_active: boolean;
  active_sessions: number;
  created_at: string;
}

interface RecruiterPass {
  id: string;
  label: string;
  max_uses: number;
  used_count: number;
  expires_at?: string;
  is_revoked: boolean;
}

export default function AdminUsersPage() {
  const router = useRouter();
  const toast = useToast();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [passes, setPasses] = useState<RecruiterPass[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passLabel, setPassLabel] = useState("");
  const [passMaxUses, setPassMaxUses] = useState(25);
  const [passDays, setPassDays] = useState(14);
  const [newPassPath, setNewPassPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revokePassTarget, setRevokePassTarget] = useState<RecruiterPass | null>(null);

  async function loadUsers() {
    try {
      const [uRes, pRes] = await Promise.all([
        apiFetch<{ users: UserSummary[] }>("/api/v1/admin/users"),
        apiFetch<{ passes: RecruiterPass[] }>("/api/v1/admin/recruiter-passes"),
      ]);
      setUsers(uRes.users);
      setPasses(pRes.passes);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
        return;
      }
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/admin/users", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setEmail("");
      setPassword("");
      toast.success("User account created.");
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create user");
    }
  }

  async function handleCreatePass(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ path: string }>("/api/v1/admin/recruiter-passes", {
        method: "POST",
        body: JSON.stringify({
          label: passLabel,
          max_uses: passMaxUses,
          valid_days: passDays,
        }),
      });
      setNewPassPath(res.path);
      setPassLabel("");
      toast.success("Recruiter Pass generated.");
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create Recruiter Pass");
    }
  }

  async function confirmRevokePass() {
    if (!revokePassTarget) return;
    try {
      await apiFetch(`/api/v1/admin/recruiter-passes/${revokePassTarget.id}/revoke`, {
        method: "POST",
      });
      toast.info(`Revoked "${revokePassTarget.label}".`);
      setRevokePassTarget(null);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to revoke pass");
    }
  }

  async function toggleActive(u: UserSummary) {
    try {
      await apiFetch(`/api/v1/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      toast.info(`${u.email} ${!u.is_active ? "activated" : "deactivated"}.`);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update user");
    }
  }

  async function revokeSessions(u: UserSummary) {
    try {
      await apiFetch(`/api/v1/admin/users/${u.id}/revoke-sessions`, { method: "POST" });
      toast.success(`Revoked sessions for ${u.email}.`);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to revoke sessions");
    }
  }

  const fullPassUrl =
    typeof window !== "undefined" && newPassPath ? `${window.location.origin}${newPassPath}` : "";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-primary">
          Users &amp; Recruiter Passes
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Provision isolated client accounts and time-limited Recruiter evaluation links.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <UserPlus className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-primary">Create Client Account</h3>
          </div>
          <form onSubmit={handleCreateUser} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@company.com"
              className="input-field py-2 text-xs"
            />
            <input
              type="password"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Initial password (min 10 chars)"
              className="input-field py-2 text-xs"
            />
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Create User
            </button>
          </form>
        </section>

        <section className="glass-card rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-primary">Create Recruiter Pass</h3>
          </div>
          <form onSubmit={handleCreatePass} className="space-y-3">
            <input
              type="text"
              required
              value={passLabel}
              onChange={(e) => setPassLabel(e.target.value)}
              placeholder="Label (e.g. Acme Corp Hiring)"
              className="input-field py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-muted">Max Uses</label>
                <input
                  type="number"
                  min={1}
                  value={passMaxUses}
                  onChange={(e) => setPassMaxUses(Number(e.target.value))}
                  className="input-field py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted">Valid Days</label>
                <input
                  type="number"
                  min={1}
                  value={passDays}
                  onChange={(e) => setPassDays(Number(e.target.value))}
                  className="input-field py-2 font-mono text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Generate Pass Link
            </button>
          </form>

          {newPassPath && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-healthy/30 bg-healthy/10 px-3.5 py-2.5 text-xs">
              <span className="truncate font-mono text-healthy">{fullPassUrl}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(fullPassUrl);
                  toast.success("Recruiter Pass URL copied.");
                }}
                className="btn-press inline-flex shrink-0 items-center gap-1 rounded-lg border border-healthy/30 bg-canvas/80 px-2.5 py-1 text-[11px] text-primary"
              >
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="border-b border-white/[0.07] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-primary">Accounts</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.06] bg-white/[0.02] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">2FA</th>
                <th className="px-4 py-3 font-medium">Sessions</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-medium text-primary">{u.email}</td>
                    <td className="px-4 py-3 font-mono text-muted">{u.role}</td>
                    <td className="px-4 py-3">
                      {u.totp_enabled ? (
                        <span className="inline-flex items-center gap-1 font-mono text-healthy">
                          <ShieldCheck className="h-3.5 w-3.5" /> Enabled
                        </span>
                      ) : (
                        <span className="font-mono text-muted">Off</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-muted">
                      {u.active_sessions}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        label={u.is_active ? "Active" : "Disabled"}
                        variant={u.is_active ? "healthy" : "critical"}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== "admin" && (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => toggleActive(u)}
                            className="btn-press rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-primary hover:bg-white/[0.08]"
                          >
                            {u.is_active ? "Disable" : "Enable"}
                          </button>
                          <button
                            type="button"
                            onClick={() => revokeSessions(u)}
                            className="btn-press rounded-lg border border-warning/30 bg-warning/10 px-2.5 py-1 text-[11px] text-warning hover:bg-warning/20"
                          >
                            Revoke Sessions
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="glass-card rounded-2xl p-5">
        <h3 className="mb-4 text-sm font-semibold text-primary">Recruiter Passes</h3>
        {passes.length === 0 ? (
          <p className="text-xs text-muted">No Recruiter Passes issued yet.</p>
        ) : (
          <div className="space-y-2.5">
            {passes.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-medium text-primary">{p.label}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                    Uses: {p.used_count} / {p.max_uses}
                    {p.expires_at ? ` · Expires ${new Date(p.expires_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusPill
                    label={p.is_revoked ? "Revoked" : "Active"}
                    variant={p.is_revoked ? "critical" : "healthy"}
                  />
                  {!p.is_revoked && (
                    <button
                      type="button"
                      onClick={() => setRevokePassTarget(p)}
                      className="btn-press rounded-lg border border-critical/30 bg-critical/10 px-3 py-1 text-[11px] text-critical hover:bg-critical/20"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(revokePassTarget)}
        title="Revoke Recruiter Pass?"
        description={`"${revokePassTarget?.label || ""}" will stop working immediately for any future sign-ins.`}
        confirmLabel="Revoke Pass"
        onConfirm={confirmRevokePass}
        onCancel={() => setRevokePassTarget(null)}
      />
    </div>
  );
}
