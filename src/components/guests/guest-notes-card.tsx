"use client";

import * as React from "react";
import { GuestNote } from "@/lib/guests/types";
import { addGuestNoteAction, deleteGuestNoteAction } from "@/lib/guests/actions";
import { Button } from "@/components/ui/button";
import { FileText, Pin, Trash2, Send } from "lucide-react";

interface GuestNotesCardProps {
  propertyId: string;
  guestId: string;
  notes: GuestNote[];
  onNotesChanged: () => void;
  canManage?: boolean;
}

export function GuestNotesCard({
  propertyId,
  guestId,
  notes,
  onNotesChanged,
  canManage = true,
}: GuestNotesCardProps) {
  const [newNote, setNewNote] = React.useState("");
  const [isPinned, setIsPinned] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await addGuestNoteAction(propertyId, guestId, newNote, isPinned);
      if (!res.success) {
        setError(res.error || "Failed to add note.");
        return;
      }
      setNewNote("");
      setIsPinned(false);
      onNotesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add note.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    try {
      await deleteGuestNoteAction(propertyId, guestId, noteId);
      onNotesChanged();
    } catch (err) {
      console.error("Delete note error:", err);
    }
  };

  return (
    <div className="p-6 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-violet-500/12 text-violet-700 border border-violet-500/25 flex items-center justify-center">
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[var(--foreground)]">Internal Staff Notes</h3>
            <p className="text-[11px] text-[var(--foreground-muted)]">
              Operational handovers, preferences &amp; special handling remarks
            </p>
          </div>
        </div>
        <span className="text-[10.5px] font-bold text-[#881326] bg-[#881326]/10 px-2.5 py-1 rounded-full border border-[#881326]/20">
          Staff Only • Internal CRM
        </span>
      </div>

      {canManage && (
        <form onSubmit={handleAddNote} className="space-y-3">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <textarea
              rows={3}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Add an internal operational note (e.g. VIP guest, requested late checkout courtesy)..."
              required
              className="w-full text-xs rounded-xl border border-[var(--input-border)] p-3.5 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)] bg-[var(--input-bg)] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)]"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--foreground)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded border-[var(--input-border)] text-[#881326] focus:ring-[#881326] h-4 w-4"
              />
              <Pin className="h-3.5 w-3.5 text-amber-600" />
              <span>Pin to top</span>
            </label>

            <Button
              type="submit"
              size="sm"
              disabled={submitting || !newNote.trim()}
              className="text-xs h-9 px-4 rounded-xl bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white font-bold gap-1.5 shadow-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? "Posting..." : "Post Note"}</span>
            </Button>
          </div>
        </form>
      )}

      {/* Notes Stream */}
      <div className="space-y-2.5 pt-2">
        {notes.length > 0 ? (
          notes.map((note) => (
            <div
              key={note.id}
              className={`p-4 rounded-xl border text-xs space-y-2 transition-colors ${
                note.is_pinned
                  ? "bg-amber-500/10 border-amber-500/30"
                  : "bg-[var(--secondary)]/65 border-[var(--border)]"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--foreground-muted)]">
                <div className="flex items-center gap-2">
                  {note.is_pinned && (
                    <span className="inline-flex items-center gap-1 text-amber-800 font-bold text-[10px] bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                      <Pin className="h-2.5 w-2.5" />
                      Pinned
                    </span>
                  )}
                  <span className="font-mono">{new Date(note.created_at).toLocaleString()}</span>
                </div>

                {canManage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(note.id)}
                    className="h-6 w-6 p-0 text-[var(--foreground-muted)] hover:text-rose-600 rounded-lg"
                    title="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>

              <p className="text-[var(--foreground)] whitespace-pre-wrap leading-relaxed text-[13px]">
                {note.note}
              </p>
            </div>
          ))
        ) : (
          <div className="p-8 text-center text-xs text-[var(--foreground-muted)] bg-[var(--secondary)]/50 rounded-xl border border-dashed border-[var(--border)]">
            No internal staff notes recorded for this guest.
          </div>
        )}
      </div>
    </div>
  );
}
