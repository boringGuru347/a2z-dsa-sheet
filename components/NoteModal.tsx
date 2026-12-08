"use client";

import React, { useState } from "react";
import { X, Trash2 } from "lucide-react";
import type { Problem } from "@/lib/types";

interface NoteModalProps {
  problem: Problem | null;
  initialNote: string;
  onClose: () => void;
  onSave: (problemId: string, note: string) => Promise<void>;
}

export default function NoteModal({
  problem,
  initialNote,
  onClose,
  onSave,
}: NoteModalProps) {
  const [note, setNote] = useState(initialNote);
  const [saving, setSaving] = useState(false);

  if (!problem) return null;

  async function handleSave() {
    if (!problem) return;
    setSaving(true);
    try {
      await onSave(problem.id, note);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (!problem) return;
    setSaving(true);
    try {
      await onSave(problem.id, "");
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Personal Note
            </div>
            <h2 className="text-base font-semibold">{problem.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
            aria-label="Close note modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <textarea
          rows={8}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              handleSave();
            }
          }}
          placeholder="Write your approach, time/space complexity, edge cases, or mistakes to remember..."
          className="w-full resize-y rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-sm outline-none focus:border-[var(--accent)]"
          autoFocus
        />

        <div className="mt-3 flex items-center justify-between gap-2">
          <div>
            {initialNote.trim().length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Note
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
              Ctrl+Enter to save
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-md bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Note"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
