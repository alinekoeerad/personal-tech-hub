"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Inbox,
  KeyRound,
  XCircle,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";

interface AccessRequest {
  id: string;
  service_id: string;
  project_name: string;
  project_slug: string;
  requester_name: string;
  requester_contact: string;
  message: string;
  status: "pending" | "approved" | "rejected";
  recruiter_pass_id?: string;
  admin_note: string;
  created_at: string;
  updated_at: string;
}

interface AdminProjectOption {
  id: string;
  name: string;
  slug: string;
}

interface ApprovedPassInfo {
  requestId: string;
  passUrl: string;
  replyText: string;
  expiresAt: string;
}

export default function AdminAccessRequestsPage() {
  const router = useRouter();
  const toast = useToast();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [projects, setProjects] = useState<AdminProjectOption[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [loading, setLoading] = useState(true);

  const [validDaysByReq, setValidDaysByReq] = useState<Record<string, number>>({});
  const [maxUsesByReq, setMaxUsesByReq] = useState<Record<string, number>>({});
  const [selectedServicesByReq, setSelectedServicesByReq] = useState<Record<string, string[]>>({});
  const [approvedInfo, setApprovedInfo] = useState<Record<string, ApprovedPassInfo>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadRequests() {
    try {
      const [reqRes, projRes] = await Promise.all([
        apiFetch<{ requests: AccessRequest[]; pending_count: number }>(
          "/api/v1/admin/access-requests"
        ),
        apiFetch<{ projects: AdminProjectOption[] }>("/api/v1/admin/content/projects"),
      ]);
      const reqList = reqRes.requests || [];
      setRequests(reqList);
      setPendingCount(reqRes.pending_count || 0);
      setProjects(projRes.projects || []);
      setSelectedServicesByReq((prev) => {
        const next = { ...prev };
        for (const r of reqList) {
          if (!next[r.id]) next[r.id] = [r.service_id];
        }
        return next;
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  function toggleServiceForRequest(requestId: string, serviceId: string) {
    setSelectedServicesByReq((prev) => {
      const current = prev[requestId] || [];
      const exists = current.includes(serviceId);
      const updated = exists
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId];
      return { ...prev, [requestId]: updated };
    });
  }

  async function handleApprove(item: AccessRequest) {
    const selectedIds = selectedServicesByReq[item.id] ?? [item.service_id];
    if (selectedIds.length === 0) {
      toast.error("Select at least one project to grant access.");
      return;
    }

    setBusyId(item.id);
    try {
      const validDays = validDaysByReq[item.id] ?? 7;
      const maxUses = maxUsesByReq[item.id] ?? 15;
      const res = await apiFetch<{
        status: string;
        pass_id: string;
        token: string;
        path: string;
        expires_at: string;
        allowed_service_ids?: string[];
      }>(`/api/v1/admin/access-requests/${item.id}/approve`, {
        method: "POST",
        body: JSON.stringify({
          valid_days: validDays,
          max_uses: maxUses,
          allowed_service_ids: selectedIds,
        }),
      });
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const passUrl = `${origin}${res.path}`;
      const grantedNames = projects
        .filter((p) => selectedIds.includes(p.id))
        .map((p) => p.name);
      const projectSummary =
        grantedNames.length > 0 ? grantedNames.join(", ") : item.project_name;
      const replyText = `Hi ${item.requester_name}, your access pass for ${projectSummary} is ready (${validDays} days, up to ${maxUses} uses):\n${passUrl}`;
      setApprovedInfo((prev) => ({
        ...prev,
        [item.id]: {
          requestId: item.id,
          passUrl,
          replyText,
          expiresAt: res.expires_at,
        },
      }));
      toast.success("Access request approved & Recruiter Pass generated.");
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to approve request");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(item: AccessRequest) {
    setBusyId(item.id);
    try {
      await apiFetch(`/api/v1/admin/access-requests/${item.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ admin_note: "" }),
      });
      toast.info("Request marked as rejected.");
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to reject request");
    } finally {
      setBusyId(null);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard.`);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  const filtered = requests.filter((r) => (filter === "all" ? true : r.status === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-primary">Access Requests</h2>
          <p className="mt-0.5 text-xs text-muted">
            Review visitor demo requests, choose which projects to unlock, and issue scoped
            Recruiter Passes.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.07] bg-surface/80 p-1 text-xs">
          {(["all", "pending", "approved", "rejected"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`rounded-lg px-3 py-1.5 font-medium capitalize transition ${
                filter === status
                  ? "border border-white/10 bg-white/[0.08] text-primary"
                  : "text-muted hover:text-primary"
              }`}
            >
              {status}
              {status === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="admin-card h-40 animate-pulse rounded-2xl p-6" />
      ) : filtered.length === 0 ? (
        <div className="admin-card flex flex-col items-center justify-center gap-2 rounded-2xl p-12 text-center">
          <Inbox className="h-7 w-7 text-muted" />
          <p className="text-sm font-medium text-primary">No access requests</p>
          <p className="text-xs text-muted">
            Visitor requests from enabled projects will appear here and notify Telegram.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const generated = approvedInfo[item.id];
            const validDays = validDaysByReq[item.id] ?? 7;
            const maxUses = maxUsesByReq[item.id] ?? 15;
            const selectedIds = selectedServicesByReq[item.id] ?? [item.service_id];

            return (
              <div key={item.id} className="admin-card space-y-4 rounded-2xl p-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-primary">
                        {item.requester_name}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(item.requester_contact, "Contact")}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[11px] text-info hover:border-white/25"
                      >
                        <span>{item.requester_contact}</span>
                        <Copy className="h-3 w-3" />
                      </button>
                      <span className="rounded-md border border-white/10 bg-canvas px-2 py-0.5 font-mono text-[11px] text-muted">
                        Requested: {item.project_name}
                      </span>
                    </div>

                    {item.message && (
                      <p className="max-w-2xl leading-relaxed text-muted">{item.message}</p>
                    )}

                    <p className="font-mono text-[11px] text-muted/70">
                      Requested {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>

                  <div>
                    {item.status === "pending" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 font-mono text-[11px] text-warning">
                        <Clock className="h-3 w-3" />
                        Pending
                      </span>
                    )}
                    {item.status === "approved" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-healthy/30 bg-healthy/10 px-2.5 py-1 font-mono text-[11px] text-healthy">
                        <CheckCircle2 className="h-3 w-3" />
                        Approved
                      </span>
                    )}
                    {item.status === "rejected" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-critical/30 bg-critical/10 px-2.5 py-1 font-mono text-[11px] text-critical">
                        <XCircle className="h-3 w-3" />
                        Rejected
                      </span>
                    )}
                  </div>
                </div>

                {item.status === "pending" && (
                  <div className="space-y-3 border-t border-border/70 pt-3">
                    {projects.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-mono text-[11px] text-muted">
                          Grant Access to Projects ({selectedIds.length} selected):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {projects.map((proj) => {
                            const checked = selectedIds.includes(proj.id);
                            return (
                              <label
                                key={proj.id}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition ${
                                  checked
                                    ? "border-accent/40 bg-accent/15 text-primary"
                                    : "border-white/10 bg-canvas text-muted hover:text-primary"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleServiceForRequest(item.id, proj.id)}
                                />
                                <span>{proj.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-1.5 text-[11px] text-muted">
                          <span>Valid Days</span>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={validDays}
                            onChange={(e) =>
                              setValidDaysByReq((prev) => ({
                                ...prev,
                                [item.id]: Number(e.target.value) || 7,
                              }))
                            }
                            className="input-field w-16 py-1 font-mono text-xs"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-[11px] text-muted">
                          <span>Max Uses</span>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={maxUses}
                            onChange={(e) =>
                              setMaxUsesByReq((prev) => ({
                                ...prev,
                                [item.id]: Number(e.target.value) || 15,
                              }))
                            }
                            className="input-field w-16 py-1 font-mono text-xs"
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleReject(item)}
                          className="btn-press rounded-xl border border-critical/30 bg-critical/10 px-3 py-1.5 text-xs font-medium text-critical hover:bg-critical/20 disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id || selectedIds.length === 0}
                          onClick={() => handleApprove(item)}
                          className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>
                            {busyId === item.id ? "Generating..." : "Approve & Create Pass"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {generated && (
                  <div className="space-y-2.5 rounded-xl border border-healthy/30 bg-healthy/10 p-4">
                    <div className="flex items-center gap-2 font-semibold text-healthy">
                      <Check className="h-4 w-4" />
                      <span>Scoped Recruiter Pass Created</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="flex-1 truncate rounded-lg border border-white/10 bg-canvas px-3 py-1.5 font-mono text-[11px] text-primary">
                        {generated.passUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(generated.passUrl, "Pass URL")}
                        className="btn-press inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-1.5 font-mono text-[11px] text-primary hover:bg-white/[0.15]"
                      >
                        <Copy className="h-3 w-3" /> Copy Link
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(generated.replyText, "Reply message")}
                        className="btn-press inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 font-mono text-[11px] text-white hover:bg-accent/90"
                      >
                        <Copy className="h-3 w-3" /> Copy Reply Message
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
