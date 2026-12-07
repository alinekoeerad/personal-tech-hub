"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ScrollText, Search } from "lucide-react";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">
            Security Audit Trail
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Immutable authentication, file download, and container lifecycle events.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadLogs(actionFilter);
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              placeholder="Filter action (FILE, LOGIN...)"
              className="input-field w-56 py-1.5 pl-8 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            className="btn-press rounded-xl bg-accent px-3.5 py-2 text-xs font-medium text-white hover:bg-accent/90"
          >
            Filter
          </button>
        </form>
      </div>

      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.07] bg-white/[0.02] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Target</th>
                <th className="px-4 py-3 font-medium">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted">
                    <ScrollText className="mx-auto mb-2 h-5 w-5 text-muted" />
                    No matching audit logs found.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="transition hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-muted tabular-nums">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-primary">
                      {l.actor_email || l.actor_type}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[11px] text-info">
                        {l.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-muted">
                      {l.target_type} {l.target_id ? `· ${l.target_id.slice(0, 8)}` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted tabular-nums">
                      {l.ip_address || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
