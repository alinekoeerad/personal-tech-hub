"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, KeyRound, ShieldCheck } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";

interface SetupResponse {
  secret: string;
  otpauth_url: string;
}

interface EnableResponse {
  status: string;
  recovery_codes: string[];
}

function TwoFactorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSetup = searchParams.get("mode") === "setup";

  const [setupData, setSetupData] = useState<SetupResponse | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isSetup) return;
    apiFetch<SetupResponse>("/api/v1/auth/2fa/setup", { method: "POST" })
      .then(setSetupData)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Failed to initialize 2FA setup");
      });
  }, [isSetup]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isSetup) {
        const res = await apiFetch<EnableResponse>("/api/v1/auth/2fa/enable", {
          method: "POST",
          body: JSON.stringify({ code }),
        });
        setRecoveryCodes(res.recovery_codes);
        return;
      }

      await apiFetch("/api/v1/auth/2fa/verify", {
        method: "POST",
        body: JSON.stringify(useRecovery ? { recovery_code: code } : { code }),
      });
      router.push("/admin");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  function copyRecoveryCodes() {
    if (!recoveryCodes) return;
    navigator.clipboard.writeText(recoveryCodes.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (recoveryCodes) {
    return (
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-healthy/40 bg-healthy/10">
            <ShieldCheck className="h-4 w-4 text-healthy" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-primary">Save Your Recovery Codes</h1>
            <p className="text-xs text-muted">
              Each code can be used once if you lose your authenticator app.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas p-4 font-mono text-xs text-primary">
          {recoveryCodes.map((rc) => (
            <div key={rc} className="rounded bg-elevated px-2.5 py-1.5 text-center">
              {rc}
            </div>
          ))}
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={copyRecoveryCodes}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-medium text-primary hover:bg-border/60"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-healthy" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy All"}</span>
          </button>
          <button
            type="button"
            onClick={() => router.push("/admin")}
            className="flex-1 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            Continue to Command Center
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-2xl">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-canvas">
          <KeyRound className="h-4 w-4 text-accent" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-primary">
            {isSetup ? "Enable Admin 2FA" : "Two-Factor Verification"}
          </h1>
          <p className="text-xs text-muted">
            {isSetup
              ? "Add this secret key to your Authenticator app, then enter the 6-digit code."
              : "Enter your 6-digit Authenticator code or a one-time recovery code."}
          </p>
        </div>
      </div>

      {isSetup && setupData && (
        <div className="mb-5 space-y-2 rounded-lg border border-border bg-canvas p-3.5 text-xs">
          <p className="text-muted">TOTP Secret Key:</p>
          <p className="break-all font-mono text-sm font-medium text-primary">{setupData.secret}</p>
          <p className="pt-1 text-muted">otpauth URI:</p>
          <p className="break-all font-mono text-[11px] text-info">{setupData.otpauth_url}</p>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-critical/40 bg-critical/10 px-3 py-2 text-xs text-critical">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="code" className="block text-xs font-medium text-muted">
            {useRecovery ? "Recovery Code (XXXX-XXXX)" : "6-Digit Authenticator Code"}
          </label>
          <input
            id="code"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={useRecovery ? "ABCD-EFGH" : "123456"}
            className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? "Verifying..." : isSetup ? "Enable 2FA & Generate Recovery Codes" : "Verify"}
        </button>
      </form>

      {!isSetup && (
        <button
          type="button"
          onClick={() => {
            setUseRecovery(!useRecovery);
            setCode("");
            setError(null);
          }}
          className="mt-4 w-full text-center text-xs text-muted hover:text-primary"
        >
          {useRecovery ? "Use 6-digit Authenticator code instead" : "Use a one-time recovery code"}
        </button>
      )}
    </div>
  );
}

export default function TwoFactorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Suspense fallback={<div className="text-xs text-muted">Loading 2FA...</div>}>
        <TwoFactorContent />
      </Suspense>
    </main>
  );
}
