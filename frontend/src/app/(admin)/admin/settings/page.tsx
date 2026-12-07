"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Download, Save } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { StatusPill, stateToVariant } from "@/components/ui/StatusPill";
import { useToast } from "@/components/ui/ToastProvider";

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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminSettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const [tgInterval, setTgInterval] = useState(30);
  const [retentionDays, setRetentionDays] = useState(180);
  const [backups, setBackups] = useState<BackupRun[]>([]);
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
      toast.error("Failed to load settings");
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveSettings() {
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
      toast.success("Platform settings saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save settings");
    }
  }

  async function runBackupNow() {
    setRunningBackup(true);
    try {
      await apiFetch("/api/v1/admin/backups/run", { method: "POST" });
      toast.success("Database backup created and stored in S3/Silo.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Backup failed");
    } finally {
      setRunningBackup(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-primary">
          Platform Settings &amp; Backups
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Telegram reporting interval, audit retention policy, and encrypted S3 database backups.
        </p>
      </div>

      <section className="glass-card rounded-2xl p-6">
        <h3 className="mb-4 text-sm font-semibold text-primary">Telemetry &amp; Retention</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              Telegram Report Interval (minutes)
            </label>
            <input
              type="number"
              min={5}
              value={tgInterval}
              onChange={(e) => setTgInterval(Number(e.target.value))}
              className="input-field py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              Audit Log Retention (days)
            </label>
            <input
              type="number"
              min={7}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="input-field py-2 font-mono text-xs"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={saveSettings}
          className="btn-press mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/90"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Settings</span>
        </button>
      </section>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-primary">Database Backups (S3 / Silo)</h3>
          </div>
          <button
            type="button"
            disabled={runningBackup}
            onClick={runBackupNow}
            className="btn-press rounded-xl border border-accent/30 bg-accent/15 px-3.5 py-1.5 text-xs font-medium text-accent hover:bg-accent/25 disabled:opacity-60"
          >
            {runningBackup ? "Running Backup..." : "Run Backup Now"}
          </button>
        </div>

        {backups.length === 0 ? (
          <p className="text-xs text-muted">No backups recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {backups.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-canvas/60 px-4 py-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-primary">{b.backup_type}</span>
                    <StatusPill label={b.status} variant={stateToVariant(b.status)} />
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-muted tabular-nums">
                    {formatBytes(b.size_bytes)} · {new Date(b.created_at).toLocaleString()}
                  </p>
                </div>
                <a
                  href={`/api/v1/admin/backups/${b.id}/download`}
                  className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-primary hover:bg-white/[0.08]"
                >
                  <Download className="h-3.5 w-3.5 text-accent" />
                  <span>Download .gz</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
