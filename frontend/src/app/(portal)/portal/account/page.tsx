"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, LogOut, ShieldAlert } from "lucide-react";
import { apiFetch, ApiError, AuthUser } from "@/lib/api";

export default function AccountSecurityPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/api/v1/auth/me")
      .then((res) => setUser(res.user))
      .catch(() => router.push("/login"));
  }, [router]);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated. Other active sessions were revoked.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update password");
    } finally {
      setLoading(false);
    }
  }

  async function handleRevokeAll() {
    await apiFetch("/api/v1/auth/revoke-all", { method: "POST" });
    router.push("/login");
  }

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-6 py-12">
      <header className="mb-8 flex items-center justify-between border-b border-border pb-5">
        <div>
          <h1 className="text-lg font-semibold text-primary">Account &amp; Security</h1>
          <p className="font-mono text-xs text-muted">{user ? user.email : "Loading..."}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/portal/files"
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            Shared Files
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-medium text-primary">Change Password</h2>
        </div>

        {message && (
          <div className="mb-4 rounded-lg border border-healthy/40 bg-healthy/10 px-3 py-2 text-xs text-healthy">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-critical/40 bg-critical/10 px-3 py-2 text-xs text-critical">
            {error}
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="currentPassword" className="block text-xs text-muted">
              Current Password
            </label>
            <input
              id="currentPassword"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="newPassword" className="block text-xs text-muted">
              New Password (min 8 characters)
            </label>
            <input
              id="newPassword"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>
      </section>

      <section className="mt-6 rounded-xl border border-critical/30 bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-critical" />
            <div>
              <h2 className="text-sm font-medium text-primary">Revoke All Active Sessions</h2>
              <p className="mt-1 text-xs text-muted">
                Immediately signs you out from every browser and device.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRevokeAll}
            className="rounded-lg border border-critical/50 bg-critical/10 px-3.5 py-2 text-xs font-medium text-critical hover:bg-critical/20"
          >
            Revoke All Sessions
          </button>
        </div>
      </section>
    </main>
  );
}
