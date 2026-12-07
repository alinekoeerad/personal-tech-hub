import { Download, FileArchive, Shield } from "lucide-react";

export default function SharedFilesPortalPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6 py-12">
      <header className="mb-8 flex items-center justify-between border-b border-border pb-5">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-accent" />
          <div>
            <h1 className="text-lg font-semibold text-primary">Shared Files</h1>
            <p className="text-xs text-muted">Isolated single-file &amp; folder access</p>
          </div>
        </div>
        <span className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs text-muted">
          Read-Only
        </span>
      </header>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-canvas">
              <FileArchive className="h-5 w-5 text-info" />
            </div>
            <div>
              <p className="font-mono text-sm text-primary">sample-project-deliverable.zip</p>
              <p className="text-xs text-muted">MinIO Presigned Download — Wired in Sprint 2</p>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-elevated px-3.5 py-2 text-xs font-medium text-muted opacity-75"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </div>
      </section>
    </main>
  );
}
