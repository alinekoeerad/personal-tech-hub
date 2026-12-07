"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Copy, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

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
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [passes, setPasses] = useState<RecruiterPass[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passLabel, setPassLabel] = useState("");
  const [passMaxUses, setPassMaxUses] = useState(25);
  const [passDays, setPassDays] = useState(14);
  const [newPassPath, setNewPassPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
      setError("Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/api/v1/admin/users", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setEmail("");
      setPassword("");
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create user");
    }
  }

  async function handleCreatePass(e: FormEvent) {
    e.preventDefault();
    setError(null);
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
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create Recruiter Pass");
    }
  }

  async function revokePass(id: string) {
    await apiFetch(`/api/v1/admin/recruiter-passes/${id}/revoke`, { method: "POST" });
    await loadUsers();
  }

  async function toggleActive(u: UserSummary) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update user");
    }
  }

  async function revokeSessions(u: UserSummary) {
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/users/${u.id}/revoke-sessions`, {
        method: "POST",
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke sessions");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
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
            <h1 className="text-lg font-semibold text-primary">Users &amp; Recruiter Passes</h1>
            <p className="text-xs text-muted">
              No public sign-up — manage authorized accounts and resume Recruiter Pass links.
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
          <UserPlus className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-medium text-primary">Create Authorized User</h2>
        </div>

        <form onSubmit={handleCreateUser} className="grid gap-3 sm:grid-cols-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="client@company.com"
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Initial password (min 8 chars)"
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Provision User
          </button>
        </form>
      </section>

      <section className="mb-8 overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-elevated/60 text-xs text-muted">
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
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted">
                  Loading users...
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-elevated/40">
                  <td className="px-4 py-3 font-mono text-xs text-primary">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-xs text-muted">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.totp_enabled ? (
                      <span className="inline-flex items-center gap-1 text-xs text-healthy">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        2FA
                      </span>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{u.active_sessions}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-medium ${
                        u.is_active ? "text-healthy" : "text-critical"
                      }`}
                    >
                      {u.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => revokeSessions(u)}
                        className="rounded border border-border bg-canvas px-2.5 py-1 text-xs text-muted hover:text-primary"
                      >
                        Revoke Sessions
                      </button>
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          className="rounded border border-border bg-canvas px-2.5 py-1 text-xs text-muted hover:text-primary"
                        >
                          {u.is_active ? "Disable" : "Enable"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-medium text-primary">Recruiter Passes (Resume Links)</h2>
        </div>

        <form onSubmit={handleCreatePass} className="mb-5 grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            value={passLabel}
            onChange={(e) => setPassLabel(e.target.value)}
            placeholder="Label (e.g. Resume-PDF-2026)"
            className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <input
            type="number"
            min={1}
            value={passMaxUses}
            onChange={(e) => setPassMaxUses(parseInt(e.target.value || "25", 10))}
            placeholder="Max uses"
            className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:border-accent focus:outline-none"
          />
          <input
            type="number"
            min={1}
            value={passDays}
            onChange={(e) => setPassDays(parseInt(e.target.value || "14", 10))}
            placeholder="Valid days"
            className="rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            Generate Pass Link
          </button>
        </form>

        {newPassPath && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-healthy/40 bg-healthy/10 px-4 py-2.5 text-xs">
            <span className="font-mono text-healthy">
              One-time Pass URL: {typeof window !== "undefined" ? window.location.origin : ""}
              {newPassPath}
            </span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(`${window.location.origin}${newPassPath}`)}
              className="inline-flex items-center gap-1 rounded border border-healthy/40 px-2.5 py-1 text-healthy"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
          </div>
        )}

        <div className="space-y-2">
          {passes.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-lg border border-border bg-canvas px-4 py-2.5 text-xs"
            >
              <div>
                <span className="font-medium text-primary">{p.label}</span>
                <span className="ml-3 font-mono text-muted">
                  Uses: {p.used_count}/{p.max_uses}
                </span>
              </div>
              {p.is_revoked ? (
                <span className="font-mono text-critical">Revoked</span>
              ) : (
                <button
                  type="button"
                  onClick={() => revokePass(p.id)}
                  className="rounded border border-critical/40 bg-critical/10 px-2.5 py-1 text-critical hover:bg-critical/20"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
