"use client";

import * as React from "react";
import { GuestPreference, PreferenceType } from "@/lib/guests/types";
import { addGuestPreferenceAction, deleteGuestPreferenceAction } from "@/lib/guests/actions";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Sparkles, Plus, Trash2, HeartHandshake, Bed, DoorOpen, Coffee } from "lucide-react";

interface GuestPreferencesCardProps {
  propertyId: string;
  guestId: string;
  preferences: GuestPreference[];
  onPreferenceChanged: () => void;
  canManage?: boolean;
}

const PREFERENCE_TYPES: {
  type: PreferenceType;
  label: string;
  icon: React.ReactNode;
  chipClass: string;
}[] = [
  {
    type: "ROOM",
    label: "Room / View",
    icon: <DoorOpen className="h-3.5 w-3.5" />,
    chipClass: "bg-sky-500/12 text-sky-700 border-sky-500/25",
  },
  {
    type: "BED",
    label: "Bed Type",
    icon: <Bed className="h-3.5 w-3.5" />,
    chipClass: "bg-violet-500/12 text-violet-700 border-violet-500/25",
  },
  {
    type: "FLOOR",
    label: "Floor Level",
    icon: <DoorOpen className="h-3.5 w-3.5" />,
    chipClass: "bg-teal-500/12 text-teal-700 border-teal-500/25",
  },
  {
    type: "DIETARY",
    label: "Dietary",
    icon: <Coffee className="h-3.5 w-3.5" />,
    chipClass: "bg-emerald-500/12 text-emerald-700 border-emerald-500/25",
  },
  {
    type: "PILLOW",
    label: "Pillow Type",
    icon: <Sparkles className="h-3.5 w-3.5" />,
    chipClass: "bg-amber-500/12 text-amber-700 border-amber-500/25",
  },
  {
    type: "COMMUNICATION",
    label: "Communication",
    icon: <HeartHandshake className="h-3.5 w-3.5" />,
    chipClass: "bg-indigo-500/12 text-indigo-700 border-indigo-500/25",
  },
  {
    type: "GENERAL",
    label: "General",
    icon: <Sparkles className="h-3.5 w-3.5" />,
    chipClass: "bg-[#881326]/12 text-[#881326] border-[#881326]/25",
  },
];

export function GuestPreferencesCard({
  propertyId,
  guestId,
  preferences,
  onPreferenceChanged,
  canManage = true,
}: GuestPreferencesCardProps) {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [type, setType] = React.useState<PreferenceType>("ROOM");
  const [value, setValue] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleAddPreference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await addGuestPreferenceAction(propertyId, guestId, type, value, notes);
      if (!res.success) {
        setError(res.error || "Failed to add preference.");
        return;
      }
      setModalOpen(false);
      setValue("");
      setNotes("");
      onPreferenceChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add preference.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (preferenceId: string) => {
    try {
      await deleteGuestPreferenceAction(propertyId, guestId, preferenceId);
      onPreferenceChanged();
    } catch (err) {
      console.error("Delete preference error:", err);
    }
  };

  return (
    <div className="p-6 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs space-y-5">
      <div className="flex items-center justify-between pb-3.5 border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-amber-500/12 text-amber-700 border border-amber-500/25 flex items-center justify-center">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[var(--foreground)]">Stay Preferences</h3>
            <p className="text-[11px] text-[var(--foreground-muted)]">
              Saved room, pillow, dietary &amp; service tags for future stays
            </p>
          </div>
        </div>

        {canManage && (
          <Button
            size="sm"
            onClick={() => setModalOpen(true)}
            className="h-9 px-3.5 text-xs gap-1.5 rounded-xl bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white font-bold shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Preference</span>
          </Button>
        )}
      </div>

      {preferences.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {preferences.map((pref) => {
            const typeConfig = PREFERENCE_TYPES.find((t) => t.type === pref.preference_type);

            return (
              <div
                key={pref.id}
                className="p-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/65 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      typeConfig?.chipClass || "bg-[var(--card)] text-[var(--foreground-muted)] border-[var(--border)]"
                    }`}
                  >
                    {typeConfig?.icon}
                    <span>{typeConfig?.label || pref.preference_type}</span>
                  </span>
                  <div className="font-bold text-[var(--foreground)] text-sm">
                    {pref.preference_value}
                  </div>
                  {pref.notes && (
                    <p className="text-[11.5px] text-[var(--foreground-muted)] leading-relaxed">
                      {pref.notes}
                    </p>
                  )}
                </div>

                {canManage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(pref.id)}
                    className="h-7 w-7 p-0 text-[var(--foreground-muted)] hover:text-rose-600 rounded-lg"
                    title="Remove preference"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 text-center text-xs text-[var(--foreground-muted)] bg-[var(--secondary)]/50 rounded-xl border border-dashed border-[var(--border)]">
          No stay preferences recorded for this guest yet.
        </div>
      )}

      {/* Add Preference Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Guest Preference"
        description="Record a guest requirement or room preference."
      >
        <form onSubmit={handleAddPreference} className="space-y-4 pt-2">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--foreground)] block">Category</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as PreferenceType)}
              className="w-full text-xs h-10 rounded-xl border border-[var(--input-border)] px-3 bg-[var(--input-bg)] text-[var(--foreground)]"
            >
              {PREFERENCE_TYPES.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--foreground)] block">
              Preference Details
            </label>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. High floor, Away from elevator, Feather pillows"
              required
              className="text-xs h-10 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--foreground)] block">
              Additional Notes (Optional)
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Operational details for front desk / housekeeping"
              className="text-xs h-10 rounded-xl"
            />
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              className="text-xs rounded-xl h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting}
              className="text-xs bg-gradient-to-r from-[#881326] to-[#A4243B] text-white font-bold rounded-xl h-9 px-4"
            >
              {submitting ? "Saving..." : "Save Preference"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
