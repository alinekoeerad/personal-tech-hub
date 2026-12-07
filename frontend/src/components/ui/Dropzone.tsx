"use client";

import { useRef, useState } from "react";
import { FileUp, X } from "lucide-react";

interface DropzoneProps {
  file: File | null;
  onFileSelect: (file: File | null) => void;
  accept?: string;
  label?: string;
  hint?: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Dropzone({
  file,
  onFileSelect,
  accept,
  label = "Drop a file here or click to browse",
  hint = "Streamed directly to encrypted S3 storage",
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) onFileSelect(dropped);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={`group relative flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-dashed px-4 py-4 transition ${
        dragging
          ? "border-accent bg-accent/10"
          : "border-white/15 bg-canvas/70 hover:border-white/30 hover:bg-canvas"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onFileSelect(e.target.files?.[0] ?? null)}
      />

      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
            dragging
              ? "border-accent/40 bg-accent/20 text-accent"
              : "border-white/10 bg-elevated text-muted group-hover:text-primary"
          }`}
        >
          <FileUp className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          {file ? (
            <>
              <p className="truncate text-xs font-medium text-primary">{file.name}</p>
              <p className="font-mono text-[11px] text-muted">{formatSize(file.size)}</p>
            </>
          ) : (
            <>
              <p className="text-xs font-medium text-primary">{label}</p>
              <p className="text-[11px] text-muted">{hint}</p>
            </>
          )}
        </div>
      </div>

      {file && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFileSelect(null);
            if (inputRef.current) inputRef.current.value = "";
          }}
          className="rounded-lg border border-white/10 bg-elevated p-1.5 text-muted hover:text-primary"
          aria-label="Clear selected file"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
