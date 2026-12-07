"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Database, Download, Save } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface BackupRun {
  id: string;
  backup_type: string;
  status: string;
  size_bytes: number;
  created_at: string;
}

interface SettingItem {
  key: string;
  value: unknown;
  category: string;
}

export default function AdminSettingsPage() {
  const router = useRouter();
  const [tgInterval, setTgInterval] = useState(30);
  const [retentionDays, setRetentionDays] = useState(180);
  const [backups, setBackups] = useState<BackupRun[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runningBackup, setRunningBackup] = useState(false);

  async function loadAll() {
    try {
      const [setRes, bkpRes] = await Promise.all([
        apiFetch<{ settings: SettingItem[] }>("/api/v1/admin/settings"),
        apiFetch<{ backups: BackupRun[] }>("/api/v1/admin/backups"),
      ]);
      for (const s of setRes.settings) {
        if (s.key === "telegram_report_interval_minutes" && typeof s.value === "number") {
          setTgInterval(s.value);
        }
        if (s.key === "audit_retention_days" && typeof s.value === "number") {
          setRetentionDays(s.value);
        }
      }
      setBackups(bkpRes.backups);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
        return;
      }
      setError("Failed to load settings");
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveSettings() {
    setError(null);
    setMessage(null);
    try {
      await Promise.all([
        apiFetch("/api/v1/admin/settings/telegram_report_interval_minutes", {
          method: "PUT",
          body: JSON.stringify({ value: tgInterval, category: "telegram" }),
        }),
        apiFetch("/api/v1/admin/settings/audit_retention_days", {
          method: "PUT",
          body: JSON.stringify({ value: retentionDays, category: "security" }),
        }),
      ]);
      setMessage("Platform settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save settings");
    }
  }

  async function runBackupNow() {
    setError(null);
    setMessage(null);
    setRunningBackup(true);
    try {
      await apiFetch("/api/v1/admin/backups/run", { method: "POST" });
      setMessage("Database backup created and stored in S3/Silo.");
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Backup failed");
    } finally {
      setRunningBackup(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-10">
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
            <h1 className="text-lg font-semibold text-primary">Platform Settings &amp; Backups</h1>
            <p className="text-xs text-muted">
              Telegram reporting interval, audit retention policy, and S3 database backups.
            </p>
          </div>
        </div>
      </header>

      {message && (
        <div className="mb-6 rounded-lg border border-healthy/40 bg-healthy/10 px-4 py-2.5 text-xs text-healthy">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-6 rounded-lg border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
          {error}
        </div>
      )}

      <section className="mb-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-sm font-medium text-primary">Operational Policies</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-muted">
              Telegram Health Report Interval (minutes)
            </label>
            <input
              type="number"
              min={0}
              value={tgInterval}
              onChange={(e) => setTgInterval(parseInt(e.target.value || "30", 10))}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-muted">
              Audit Log Retention (days)
            </label>
            <input
              type="number"
              min={30}
              value={retentionDays}
              onChange={(e) => setRetentionDays(parseInt(e.target.value || "180", 10))}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-primary focus:border-accent focus:outline-none"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={saveSettings}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Settings</span>
        </button>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-medium text-primary">Automated &amp; Manual Backups</h2>
          </div>
          <button
            type="button"
            disabled={runningBackup}
            onClick={runBackupNow}
            className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            {runningBackup ? "Running Backup..." : "Run Backup Now"}
          </button>
        </div>

        <div className="space-y-2.5">
          {backups.length === 0 ? (
            <p className="text-xs text-muted">No backups created yet.</p>
          ) : (
            backups.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-border bg-canvas px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-mono text-primary">{b.backup_type}</span>
                  <span
                    className={`ml-2 font-mono ${
                      b.status === "success" ? "text-healthy" : "text-critical"
                    }`}
                  >
                    {b.status}
                  </span>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">
                    {new Date(b.created_at).toLocaleString()} · {b.size_bytes} B
                  </p>
                </div>
                {b.status === "success" && (
                  <a
                    href={`/api/v1/admin/backups/${b.id}/download`}
                    className="inline-flex items-center gap-1 rounded border border-border bg-surface px-3 py-1.5 text-xs text-primary hover:bg-elevated"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
