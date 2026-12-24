"use client";

import { FormEvent, useMemo, useState } from "react";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";
import { Entry } from "./types";

interface EntriesTabProps {
  entries: Entry[];
  onReload: () => Promise<void>;
}

const TYPE_FILTERS: { key: "all" | Entry["entry_type"]; label: string }[] = [
  { key: "all", label: "All" },
  { key: "experience", label: "Experience" },
  { key: "skill", label: "Skills" },
  { key: "education", label: "Education" },
  { key: "achievement", label: "Achievements" },
];

export function EntriesTab({ entries, onReload }: EntriesTabProps) {
  const toast = useToast();
  const [filterType, setFilterType] = useState<"all" | Entry["entry_type"]>("all");
  const [query, setQuery] = useState("");

  // Add entry state
  const [entryType, setEntryType] = useState<Entry["entry_type"]>("experience");
  const [entryTitle, setEntryTitle] = useState("");
  const [entrySubtitle, setEntrySubtitle] = useState("");
  const [entryDesc, setEntryDesc] = useState("");
  const [entryDirection, setEntryDirection] = useState<"ltr" | "rtl">("ltr");
  const [entrySortOrder, setEntrySortOrder] = useState<number>(0);
  const [addingEntry, setAddingEntry] = useState(false);

  // Edit entry state
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editType, setEditType] = useState<Entry["entry_type"]>("experience");
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDirection, setEditDirection] = useState<"ltr" | "rtl">("ltr");
  const [editSortOrder, setEditSortOrder] = useState<number>(0);

  // Entry image state
  const [entryImageBust, setEntryImageBust] = useState(() => Date.now());
  const [entryImageFiles, setEntryImageFiles] = useState<Record<string, File | null>>({});
  const [entryImageCaptions, setEntryImageCaptions] = useState<Record<string, string>>({});

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((en) => {
      if (filterType !== "all" && en.entry_type !== filterType) return false;
      if (!q) return true;
      return (
        en.title.toLowerCase().includes(q) ||
        en.subtitle.toLowerCase().includes(q) ||
        en.description.toLowerCase().includes(q)
      );
    });
  }, [entries, filterType, query]);

  async function addEntry(e: FormEvent) {
    e.preventDefault();
    if (addingEntry) return;
    setAddingEntry(true);
    try {
      await apiFetch("/api/v1/admin/content/entries", {
        method: "POST",
        body: JSON.stringify({
          entry_type: entryType,
          title: entryTitle,
          subtitle: entrySubtitle,
          description: entryDesc,
          text_direction: entryDirection,
          sort_order: Number(entrySortOrder) || 0,
        }),
      });
      setEntryTitle("");
      setEntrySubtitle("");
      setEntryDesc("");
      toast.success("Entry added to portfolio.");
      await onReload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add entry");
    } finally {
      setAddingEntry(false);
    }
  }

  function startEditEntry(en: Entry) {
    setEditingEntryId(en.id);
    setEditType(en.entry_type);
    setEditTitle(en.title);
    setEditSubtitle(en.subtitle);
    setEditDesc(en.description);
    setEditDirection(en.text_direction === "rtl" ? "rtl" : "ltr");
    setEditSortOrder(en.sort_order ?? 0);
  }

  async function saveEditEntry(id: string) {
    try {
      await apiFetch(`/api/v1/admin/content/entries/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          entry_type: editType,
          title: editTitle,
          subtitle: editSubtitle,
          description: editDesc,
          text_direction: editDirection,
          sort_order: Number(editSortOrder) || 0,
        }),
      });
      setEditingEntryId(null);
      toast.success("Entry updated.");
      await onReload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update entry");
    }
  }

  async function uploadEntryImage(id: string) {
    const file = entryImageFiles[id];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    form.append("caption", entryImageCaptions[id] || "");
    const res = await fetch(`/api/v1/admin/content/entries/${id}/image`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      toast.error("Entry image upload failed");
      return;
    }
    setEntryImageFiles((prev) => ({ ...prev, [id]: null }));
    setEntryImageCaptions((prev) => ({ ...prev, [id]: "" }));
    setEntryImageBust(Date.now());
    toast.success("Entry image uploaded.");
    await onReload();
  }

  async function deleteEntryImage(id: string) {
    await apiFetch(`/api/v1/admin/content/entries/${id}/image`, { method: "DELETE" });
    toast.info("Entry image removed.");
    await onReload();
  }

  async function deleteEntry(id: string) {
    await apiFetch(`/api/v1/admin/content/entries/${id}`, { method: "DELETE" });
    toast.info("Entry removed.");
    await onReload();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={addEntry} className="admin-card grid gap-3 rounded-2xl p-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h3 className="text-base font-semibold text-primary">Add New Entry</h3>
          <p className="text-xs text-muted">
            Add work experience, skill groups, education, or achievements.
          </p>
        </div>

        <select
          value={entryType}
          onChange={(e) => setEntryType(e.target.value as Entry["entry_type"])}
          className="input-field"
        >
          <option value="experience">Experience</option>
          <option value="skill">Skill Group</option>
          <option value="education">Education</option>
          <option value="achievement">Achievement</option>
        </select>
        <input
          type="text"
          required
          value={entryTitle}
          onChange={(e) => setEntryTitle(e.target.value)}
          placeholder="Title (e.g. Senior Backend Engineer)"
          className="input-field"
        />
        <input
          type="text"
          value={entrySubtitle}
          onChange={(e) => setEntrySubtitle(e.target.value)}
          placeholder="Subtitle / Dates (e.g. Acme · 2023–Present)"
          className="input-field"
        />
        <input
          type="number"
          value={entrySortOrder}
          onChange={(e) => setEntrySortOrder(Number(e.target.value))}
          placeholder="Sort Order"
          className="input-field font-mono"
        />
        <input
          type="text"
          value={entryDesc}
          onChange={(e) => setEntryDesc(e.target.value)}
          dir={entryDirection}
          placeholder="Description (comma-separated for skills, or [label](https://...) links)"
          className={`input-field sm:col-span-2 ${entryDirection === "rtl" ? "font-fa" : ""}`}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={addingEntry}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {addingEntry ? "Adding..." : "Add Entry"}
          </button>
          <div className="inline-flex items-center gap-2">
            <span className="text-xs text-muted">Direction:</span>
            <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setEntryDirection("ltr")}
                className={`rounded-md px-2.5 py-0.5 ${
                  entryDirection === "ltr" ? "bg-elevated text-primary" : "text-muted"
                }`}
              >
                LTR
              </button>
              <button
                type="button"
                onClick={() => setEntryDirection("rtl")}
                className={`rounded-md px-2.5 py-0.5 ${
                  entryDirection === "rtl" ? "bg-elevated text-primary" : "text-muted"
                }`}
              >
                RTL
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterType(f.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filterType === f.key
                  ? "bg-accent text-white"
                  : "text-muted hover:text-primary"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter entries..."
            className="input-field py-2 pl-9 text-xs"
          />
        </div>
      </div>

      <div className="space-y-3">
        {filteredEntries.map((en) => {
          const isEditing = editingEntryId === en.id;
          const selectedFile = entryImageFiles[en.id] ?? null;
          return (
            <div key={en.id} className="admin-card space-y-3 rounded-2xl p-5 text-sm">
              {isEditing ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as Entry["entry_type"])}
                    className="input-field"
                  >
                    <option value="experience">Experience</option>
                    <option value="skill">Skill Group</option>
                    <option value="education">Education</option>
                    <option value="achievement">Achievement</option>
                  </select>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="text"
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    placeholder="Subtitle"
                    className="input-field"
                  />
                  <input
                    type="number"
                    value={editSortOrder}
                    onChange={(e) => setEditSortOrder(Number(e.target.value))}
                    placeholder="Sort order"
                    className="input-field font-mono"
                  />
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    dir={editDirection}
                    className={`input-field sm:col-span-2 ${
                      editDirection === "rtl" ? "font-fa" : ""
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveEditEntry(en.id)}
                        className="btn-press inline-flex items-center gap-1 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-medium text-white"
                      >
                        <Check className="h-3.5 w-3.5" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingEntryId(null)}
                        className="btn-press inline-flex items-center gap-1 rounded-xl border border-border bg-canvas px-3.5 py-1.5 text-xs text-muted hover:text-primary"
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </button>
                    </div>
                    <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5 font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => setEditDirection("ltr")}
                        className={`rounded-md px-2.5 py-0.5 ${
                          editDirection === "ltr" ? "bg-elevated text-primary" : "text-muted"
                        }`}
                      >
                        LTR
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditDirection("rtl")}
                        className={`rounded-md px-2.5 py-0.5 ${
                          editDirection === "rtl" ? "bg-elevated text-primary" : "text-muted"
                        }`}
                      >
                        RTL
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-info">
                        {en.entry_type}
                      </span>
                      <span className="rounded-md border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-muted">
                        #{en.sort_order ?? 0}
                      </span>
                      <span className="font-semibold text-primary">{en.title}</span>
                      {en.subtitle && <span className="text-xs text-muted">({en.subtitle})</span>}
                    </div>
                    {en.description && <p className="text-xs text-muted">{en.description}</p>}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditEntry(en)}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-primary"
                      aria-label={`Edit ${en.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteEntry(en.id)}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-critical/10 hover:text-critical"
                      aria-label={`Delete ${en.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-3">
                {en.has_image && (
                  <div className="flex items-center gap-2">
                    <img
                      src={`/api/v1/public/entries/${en.id}/image?t=${entryImageBust}`}
                      alt={en.image_caption || en.title}
                      className="h-12 w-16 rounded-lg border border-border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => deleteEntryImage(en.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-critical/30 bg-critical/10 px-2 py-1 text-[11px] text-critical hover:bg-critical/20"
                    >
                      <Trash2 className="h-3 w-3" /> Remove Image
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-border bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-muted hover:text-primary">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        setEntryImageFiles((prev) => ({
                          ...prev,
                          [en.id]: e.target.files?.[0] ?? null,
                        }))
                      }
                    />
                    <span>{selectedFile ? selectedFile.name : "Attach Image"}</span>
                  </label>
                  {selectedFile && (
                    <>
                      <input
                        type="text"
                        value={entryImageCaptions[en.id] || ""}
                        onChange={(e) =>
                          setEntryImageCaptions((prev) => ({
                            ...prev,
                            [en.id]: e.target.value,
                          }))
                        }
                        placeholder="Caption (optional)"
                        className="input-field w-44 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => uploadEntryImage(en.id)}
                        className="btn-press rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-white hover:bg-accent/90"
                      >
                        Upload
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
