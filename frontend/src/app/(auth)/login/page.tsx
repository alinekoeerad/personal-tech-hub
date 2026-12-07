import { Lock } from "lucide-react";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-canvas">
            <Lock className="h-4 w-4 text-accent" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-primary">Sign In</h1>
            <p className="text-xs text-muted">Authorized accounts only</p>
          </div>
        </div>

        <form className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-medium text-muted">
              Email
            </label>
            <input
              id="email"
              type="email"
              placeholder="admin@localhost"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-muted">
              Password
            </label>
            <input
              id="password"
              type="password"
              placeholder="••••••••••••"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled
            className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white opacity-80 transition hover:opacity-100 disabled:cursor-not-allowed"
          >
            Continue (Wired in Sprint 1)
          </button>
        </form>
      </div>
    </main>
  );
}
