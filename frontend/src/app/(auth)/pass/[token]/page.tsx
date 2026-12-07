"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-6 text-center shadow-2xl">
        {error ? (
          <>
            <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-critical" />
            <h1 className="text-base font-semibold text-primary">Access Unavailable</h1>
            <p className="mt-2 text-xs text-muted">{error}</p>
          </>
        ) : (
          <>
            <KeyRound className="mx-auto mb-3 h-8 w-8 animate-pulse text-accent" />
            <h1 className="text-base font-semibold text-primary">Verifying Recruiter Pass</h1>
            <p className="mt-2 text-xs text-muted">
              Preparing your read-only evaluation workspace...
            </p>
          </>
        )}
      </div>
    </main>
  );
}
