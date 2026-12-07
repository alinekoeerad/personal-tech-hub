"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldAlert } from "lucide-react";
import { apiFetch, ApiError, AuthUser } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export default function AccountSecurityPage() {
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/api/v1/auth/me")
      .then((res) => setUser(res.user))
      .catch(() => router.push("/login"));
  }, [router]);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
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
      toast.success("Password updated. Other active sessions were revoked.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update password");
    } finally {
      setLoading(false);
    }
  }

  async function handleRevokeAll() {
    await apiFetch("/api/v1/auth/revoke-all", { method: "POST" });
    setConfirmOpen(false);
    router.push("/login");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-white/[0.07] pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-primary">
          Account &amp; Security
        </h1>
        <p className="mt-1 font-mono text-xs text-muted">{user ? user.email : "Loading..."}</p>
      </div>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <KeyRound className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-primary">Change Password</h2>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="cur-pw" className="block text-xs font-medium text-muted">
              Current Password
            </label>
            <input
              id="cur-pw"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-pw" className="block text-xs font-medium text-muted">
              New Password (minimum 10 characters)
            </label>
            <input
              id="new-pw"
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-press rounded-xl bg-accent px-4 py-2.5 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-60"
          >
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>
      </section>

      <section className="glass-card rounded-2xl border-critical/20 p-6">
        <div className="mb-3 flex items-center gap-2.5">
          <ShieldAlert className="h-4 w-4 text-critical" />
          <h2 className="text-sm font-semibold text-primary">Revoke All Sessions</h2>
        </div>
        <p className="mb-5 text-xs leading-relaxed text-muted">
          Immediately invalidate all active browser and API sessions for your account across every
          device. You will be signed out right away.
        </p>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="btn-press rounded-xl border border-critical/30 bg-critical/10 px-4 py-2 text-xs font-medium text-critical hover:bg-critical/20"
        >
          Revoke All Sessions
        </button>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title="Revoke all active sessions?"
        description="Every device currently signed in to your account will be logged out immediately."
        confirmLabel="Revoke All"
        onConfirm={handleRevokeAll}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
