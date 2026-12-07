"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { KeyRound, ShieldAlert } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

export default function RecruiterPassGatewayPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.token) return;
    apiFetch("/api/v1/auth/recruiter-pass", {
      method: "POST",
      body: JSON.stringify({ token: params.token }),
    })
      .then(() => router.push("/portal/apps"))
      .catch((err) => {
        setError(
          err instanceof ApiError
            ? err.message
            : "This Recruiter Pass is invalid, expired, or revoked."
        );
      });
  }, [params.token, router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", duration: 0.35, bounce: 0 }}
        className="glass-panel w-full max-w-sm rounded-2xl p-7 text-center"
      >
        {error ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-critical/30 bg-critical/10 text-critical">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h1 className="text-base font-semibold tracking-tight text-primary">
              Access Unavailable
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-muted">{error}</p>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15 text-accent">
              <KeyRound className="h-5 w-5 animate-pulse" />
            </div>
            <h1 className="text-base font-semibold tracking-tight text-primary">
              Verifying Recruiter Pass
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Preparing your read-only evaluation workspace...
            </p>
          </>
        )}
      </motion.div>
    </main>
  );
}
