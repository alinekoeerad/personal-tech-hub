"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, KeyRound, ShieldCheck } from "lucide-react";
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
  const [secretCopied, setSecretCopied] = useState(false);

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

  function downloadRecoveryCodes() {
    if (!recoveryCodes) return;
    const blob = new Blob([recoveryCodes.join("\n") + "\n"], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "personal-tech-hub-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (recoveryCodes) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", duration: 0.35, bounce: 0 }}
        className="glass-panel w-full max-w-md rounded-2xl p-7"
      >
        <div className="mb-5 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-healthy/30 bg-healthy/15 text-healthy">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-primary">
              Save Your Recovery Codes
            </h1>
            <p className="text-xs text-muted">
              Each code can be used once if you lose your authenticator app.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.08] bg-canvas/80 p-4 font-mono text-xs text-primary">
          {recoveryCodes.map((rc) => (
            <div key={rc} className="rounded-lg border border-white/[0.05] bg-elevated px-2.5 py-2 text-center">
              {rc}
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={copyRecoveryCodes}
            className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs font-medium text-primary hover:bg-white/[0.1]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-healthy" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy All"}</span>
          </button>
          <button
            type="button"
            onClick={downloadRecoveryCodes}
            className="btn-press inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs font-medium text-primary hover:bg-white/[0.1]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.TXT</span>
          </button>
          <button
            type="button"
            onClick={() => router.push("/admin")}
            className="btn-press w-full rounded-xl bg-accent px-4 py-2.5 text-xs font-medium text-white hover:bg-accent/90"
          >
            Continue to Command Center
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", duration: 0.35, bounce: 0 }}
      className="glass-panel w-full max-w-md rounded-2xl p-7"
    >
      <div className="mb-6 flex items-center gap-3.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
          <KeyRound className="h-4 w-4" />
        </div>
        <div>
          <h1 className="text-base font-semibold tracking-tight text-primary">
            {isSetup ? "Enable Admin 2FA" : "Two-Factor Verification"}
          </h1>
          <p className="text-xs text-muted">
            {isSetup
              ? "Scan the QR code with your Authenticator app, then verify."
              : "Enter your 6-digit Authenticator code or a recovery code."}
          </p>
        </div>
      </div>

      {isSetup && setupData && (
        <div className="mb-5 space-y-4 rounded-xl border border-white/[0.08] bg-canvas/80 p-4">
          <div className="flex justify-center">
            <div className="rounded-xl bg-white p-3 shadow-md">
              <QRCodeSVG value={setupData.otpauth_url} size={168} level="M" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-elevated px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted">Manual Key</p>
              <p className="truncate font-mono text-xs font-medium text-primary">
                {setupData.secret}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(setupData.secret);
                setSecretCopied(true);
                setTimeout(() => setSecretCopied(false), 1800);
              }}
              className="btn-press shrink-0 rounded-lg border border-white/10 bg-canvas px-2.5 py-1.5 text-[11px] text-muted hover:text-primary"
            >
              {secretCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl border border-critical/30 bg-critical/10 px-3.5 py-2.5 text-xs text-critical">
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
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={useRecovery ? "ABCD-EFGH" : "123456"}
            className="input-field font-mono tracking-wider"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-press w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-60"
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
          className="mt-4 w-full text-center text-xs text-muted transition hover:text-primary"
        >
          {useRecovery ? "Use 6-digit Authenticator code instead" : "Use a one-time recovery code"}
        </button>
      )}
    </motion.div>
  );
}

export default function TwoFactorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Suspense fallback={<div className="text-xs text-muted">Loading 2FA...</div>}>
        <TwoFactorContent />
      </Suspense>
    </main>
  );
}
