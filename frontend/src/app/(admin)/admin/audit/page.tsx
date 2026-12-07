"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ScrollText } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface AuditLog {
  id: number;
  actor_email: string;
  actor_type: string;
  action: string;
  target_type: string;
  target_id: string;
  ip_address: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export default function AdminAuditPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadLogs(filterValue = actionFilter) {
    try {
      const q = filterValue ? `&action=${encodeURIComponent(filterValue)}` : "";
      const res = await apiFetch<{ logs: AuditLog[] }>(`/api/v1/admin/audit?limit=150${q}`);
      setLogs(res.logs);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs("");
  }, []);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin</span>
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-primary">Audit Logs</h1>
            <p className="text-xs text-muted">
              Immutable security, file download, and infrastructure activity trail.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter action (e.g. FILE, LOGIN)..."
            className="rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={() => loadLogs(actionFilter)}
            className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            Filter
          </button>
        </div>
      </header>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-elevated/60 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Time</th>
              <th className="px-4 py-3 font-medium">Actor</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Target</th>
              <th className="px-4 py-3 font-medium">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-xs text-muted">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted">
                  <ScrollText className="mx-auto mb-2 h-5 w-5 text-muted" />
                  No matching audit logs found.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-elevated/40">
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-primary">
                    {l.actor_email || l.actor_type}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-info">
                      {l.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {l.target_type ? `${l.target_type}:${l.target_id.slice(0, 8)}` : "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{l.ip_address || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
