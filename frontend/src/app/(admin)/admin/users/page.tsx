"use client";

import { useCallback, useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/Drawer";
import { StatusPill } from "@/components/ui/StatusPill";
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

const PASS_PATHS_STORAGE_KEY = "pth_recruiter_pass_paths";

export default function AdminUsersPage() {
  const router = useRouter();
  const toast = useToast();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [passes, setPasses] = useState<RecruiterPass[]>([]);
  const [loading, setLoading] = useState(true);

  // Drawers
  const [userDrawerOpen, setUserDrawerOpen] = useState(false);
  const [passDrawerOpen, setPassDrawerOpen] = useState(false);

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passLabel, setPassLabel] = useState("");
  const [passMaxUses, setPassMaxUses] = useState(25);
  const [passDays, setPassDays] = useState(14);
  const [passPaths, setPassPaths] = useState<Record<string, string>>({});

  const [revokePassTarget, setRevokePassTarget] = useState<RecruiterPass | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PASS_PATHS_STORAGE_KEY);
      if (saved) setPassPaths(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const loadUsers = useCallback(async () => {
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
  }, [router, toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/admin/users", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setEmail("");
      setPassword("");
      setUserDrawerOpen(false);
      toast.success("User account created.");
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create user");
    }
  }

  async function handleCreatePass(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ id: string; path: string }>("/api/v1/admin/recruiter-passes", {
        method: "POST",
        body: JSON.stringify({
          label: passLabel,
          max_uses: passMaxUses,
          valid_days: passDays,
        }),
      });
      const updated = { ...passPaths, [res.id]: res.path };
      setPassPaths(updated);
      try {
        sessionStorage.setItem(PASS_PATHS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      if (typeof window !== "undefined") {
        navigator.clipboard.writeText(`${window.location.origin}${res.path}`).catch(() => {});
      }
      setPassLabel("");
      setPassDrawerOpen(false);
      toast.success("Recruiter Pass created and link copied to clipboard.");
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create Recruiter Pass");
    }
  }

  function copyPassLink(p: RecruiterPass) {
    const path = passPaths[p.id];
    if (!path) {
      toast.info(
        "One-time pass links are only stored in memory for the session they were created. Generate a new pass for a fresh link."
      );
      return;
    }
    const url = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(url);
    toast.success(`Copied pass link for "${p.label}".`);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">
            Users &amp; Recruiter Passes
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Provision isolated client accounts and time-limited Recruiter evaluation links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setUserDrawerOpen(true)}
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-primary hover:bg-elevated"
          >
            <UserPlus className="h-3.5 w-3.5 text-accent" />
            <span>Create User</span>
          </button>
          <button
            type="button"
            onClick={() => setPassDrawerOpen(true)}
            className="btn-press inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>New Recruiter Pass</span>
          </button>
        </div>
      </div>

      <section className="admin-card overflow-hidden rounded-2xl">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="text-sm font-semibold text-primary">Accounts</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-elevated/70 text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">2FA</th>
                <th className="px-4 py-3 font-medium">Sessions</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="transition hover:bg-elevated/40">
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
                            className="btn-press rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-primary hover:bg-elevated"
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

      <section className="admin-card overflow-hidden rounded-2xl">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="text-sm font-semibold text-primary">Recruiter Passes</h3>
        </div>
        {passes.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted">No Recruiter Passes issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-elevated/70 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Label</th>
                  <th className="px-4 py-3 font-medium">Usage</th>
                  <th className="px-4 py-3 font-medium">Expires</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {passes.map((p) => (
                  <tr key={p.id} className="transition hover:bg-elevated/40">
                    <td className="px-4 py-3 font-medium text-primary">{p.label}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-muted">
                      {p.used_count} / {p.max_uses}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-muted">
                      {p.expires_at ? new Date(p.expires_at).toLocaleDateString() : "Never"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        label={p.is_revoked ? "Revoked" : "Active"}
                        variant={p.is_revoked ? "critical" : "healthy"}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!p.is_revoked && (
                          <button
                            type="button"
                            onClick={() => copyPassLink(p)}
                            className="btn-press inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-primary hover:bg-elevated"
                          >
                            <Copy className="h-3 w-3 text-accent" />
                            <span>Copy Pass Link</span>
                          </button>
                        )}
                        {!p.is_revoked && (
                          <button
                            type="button"
                            onClick={() => setRevokePassTarget(p)}
                            className="btn-press rounded-lg border border-critical/30 bg-critical/10 px-2.5 py-1 text-[11px] text-critical hover:bg-critical/20"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create User Drawer */}
      <Drawer
        open={userDrawerOpen}
        onClose={() => setUserDrawerOpen(false)}
        title="Create Client Account"
        subtitle="Provision an isolated portal user (no public sign-up)"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@company.com"
              className="input-field py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">
              Initial Password (min 10 chars)
            </label>
            <input
              type="password"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="input-field py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserDrawerOpen(false)}
              className="btn-press rounded-xl border border-border bg-canvas px-4 py-2 text-xs text-muted hover:text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Create User
            </button>
          </div>
        </form>
      </Drawer>

      {/* Create Recruiter Pass Drawer */}
      <Drawer
        open={passDrawerOpen}
        onClose={() => setPassDrawerOpen(false)}
        title="Generate Recruiter Pass"
        subtitle="Create a time-limited evaluation link for hiring managers"
      >
        <form onSubmit={handleCreatePass} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Pass Label</label>
            <input
              type="text"
              required
              value={passLabel}
              onChange={(e) => setPassLabel(e.target.value)}
              placeholder="e.g. Acme Corp Hiring"
              className="input-field py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted">Max Uses</label>
              <input
                type="number"
                min={1}
                value={passMaxUses}
                onChange={(e) => setPassMaxUses(Number(e.target.value))}
                className="input-field py-2 font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted">Valid Days</label>
              <input
                type="number"
                min={1}
                value={passDays}
                onChange={(e) => setPassDays(Number(e.target.value))}
                className="input-field py-2 font-mono text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPassDrawerOpen(false)}
              className="btn-press rounded-xl border border-border bg-canvas px-4 py-2 text-xs text-muted hover:text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-press rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
            >
              Generate &amp; Copy Link
            </button>
          </div>
        </form>
      </Drawer>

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
