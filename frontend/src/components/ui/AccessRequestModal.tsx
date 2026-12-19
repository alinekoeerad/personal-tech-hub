"use client";

import { FormEvent, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, KeyRound, Mail, Send, X } from "lucide-react";

interface AccessRequestModalProps {
  project: {
    slug: string;
    name: string;
    access_request_label?: string;
  } | null;
  socialLinks?: Record<string, string>;
  onClose: () => void;
}

export function AccessRequestModal({
  project,
  socialLinks,
  onClose,
}: AccessRequestModalProps) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!project) return;
    setName("");
    setContact("");
    setMessage("");
    setSubmitted(false);
    setError("");
  }, [project?.slug]);

  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [project, onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!project) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(
        `/api/v1/public/projects/${encodeURIComponent(project.slug)}/request-access`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requester_name: name.trim(),
            requester_contact: contact.trim(),
            message: message.trim(),
          }),
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Failed to submit request");
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit request");
    } finally {
      setSubmitting(false);
    }
  }

  const telegram = socialLinks?.telegram?.trim();
  const email = socialLinks?.email?.trim();

  return (
    <AnimatePresence>
      {project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            className="glass-panel relative z-10 w-full max-w-md rounded-2xl p-6"
          >
            <button
              type="button"
              onClick={onClose}
              className="btn-press absolute right-4 top-4 rounded-full border border-white/10 bg-white/[0.05] p-1.5 text-muted hover:text-primary"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-primary">
                  {project.access_request_label || "Request Demo Access"}
                </h3>
                <p className="font-mono text-xs text-muted">{project.name}</p>
              </div>
            </div>

            {submitted ? (
              <div className="space-y-4 py-3">
                <div className="flex items-start gap-3 rounded-xl border border-healthy/30 bg-healthy/10 p-4 text-xs leading-relaxed text-primary">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-healthy" />
                  <div>
                    <p className="font-semibold">Request received</p>
                    <p className="mt-1 text-muted">
                      Your request has been sent to the admin. Once approved, a scoped access pass
                      will be sent to <span className="font-mono text-primary">{contact}</span>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="btn-press w-full rounded-xl bg-accent px-4 py-2.5 text-xs font-medium text-white hover:bg-accent/90"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">Your Name</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sara Ahmadi"
                    className="input-field py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Email or Telegram @username
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="you@company.com or @username"
                    className="input-field py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Message (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Briefly describe what you'd like to test or review..."
                    className="input-field py-2 text-xs"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-critical/30 bg-critical/10 px-3 py-2 text-xs text-critical">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-press w-full rounded-xl bg-accent px-4 py-2.5 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50"
                >
                  {submitting ? "Sending Request..." : "Send Access Request"}
                </button>

                {(telegram || email) && (
                  <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/[0.08] pt-3 text-[11px] text-muted">
                    <span>Or reach out directly:</span>
                    {telegram && (
                      <a
                        href={telegram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-accent hover:underline"
                      >
                        <Send className="h-3 w-3" />
                        <span>Telegram</span>
                      </a>
                    )}
                    {email && (
                      <a
                        href={email.startsWith("mailto:") ? email : `mailto:${email}`}
                        className="inline-flex items-center gap-1 font-mono text-accent hover:underline"
                      >
                        <Mail className="h-3 w-3" />
                        <span>Email</span>
                      </a>
                    )}
                  </div>
                )}
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
