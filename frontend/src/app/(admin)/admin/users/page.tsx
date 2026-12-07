"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, UserPlus } from "lucide-react";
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

export default function AdminUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadUsers() {
    try {
      const res = await apiFetch<{ users: UserSummary[] }>("/api/v1/admin/users");
      setUsers(res.users);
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
            <h1 className="text-lg font-semibold text-primary">Users &amp; Access Provisioning</h1>
            <p className="text-xs text-muted">
              No public sign-up — accounts are provisioned exclusively by Admin.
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

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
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
    </main>
  );
}
