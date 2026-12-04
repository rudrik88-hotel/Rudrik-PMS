"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { FormErrorBanner } from "@/components/ui/form-shell";
import { assignRoomAction } from "@/lib/bookings/actions";
import { getAvailableRooms } from "@/lib/bookings/queries";
import { ReservationRoom } from "@/lib/bookings/types";
import { createClient } from "@/lib/supabase/client";
import { BedDouble, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AssignRoomModalProps {
  open: boolean;
  reservationId: string;
  reservationRoom: ReservationRoom | null;
  propertyId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AssignRoomModal({
  open,
  reservationId,
  reservationRoom,
  propertyId,
  onClose,
  onSuccess,
}: AssignRoomModalProps) {
  const [selectedRoomId, setSelectedRoomId] = React.useState<string>("");
  const [availableRooms, setAvailableRooms] = React.useState<
    { id: string; room_number: string; room_name: string | null }[]
  >([]);
  const [loadingRooms, setLoadingRooms] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const supabase = React.useMemo(() => createClient(), []);

  const loadRooms = React.useCallback(async () => {
    if (!reservationRoom) return;
    setLoadingRooms(true);
    try {
      const rooms = await getAvailableRooms(
        supabase,
        propertyId,
        reservationRoom.check_in_date,
        reservationRoom.check_out_date,
        reservationRoom.room_type_id
      );

      setAvailableRooms(rooms);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load rooms";
      setError(msg);
    } finally {
      setLoadingRooms(false);
    }
  }, [reservationRoom, supabase, propertyId]);

  React.useEffect(() => {
    let isMounted = true;
    if (open && reservationRoom) {
      void Promise.resolve().then(() => {
        if (!isMounted) return;
        setSelectedRoomId(reservationRoom.room_id || "");
        setError(null);
        void loadRooms();
      });
    }
    return () => {
      isMounted = false;
    };
  }, [open, reservationRoom, loadRooms]);

  if (!reservationRoom) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const roomIdToAssign = selectedRoomId.trim() === "" ? null : selectedRoomId;
    const res = await assignRoomAction(
      reservationId,
      propertyId,
      reservationRoom.id,
      roomIdToAssign
    );
    setSaving(false);

    if (res.success) {
      onSuccess();
      onClose();
    } else {
      setError(res.error || "Failed to assign room.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign Physical Room"
      description={`${reservationRoom.room_type_name} · ${reservationRoom.check_in_date} to ${reservationRoom.check_out_date}`}
      icon={<BedDouble className="h-4.5 w-4.5" />}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrorBanner message={error} />

        <div>
          <Label>Tap a Room Number Below</Label>
          {loadingRooms ? (
            <div className="py-6 text-center text-xs text-[var(--foreground-muted)] animate-pulse">
              Checking free rooms for these dates...
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => setSelectedRoomId("")}
                className={cn(
                  "p-3 rounded-xl border text-left transition-all cursor-pointer",
                  selectedRoomId === ""
                    ? "border-[#881326] bg-[#881326]/[0.07] ring-2 ring-[#881326]/20"
                    : "border-dashed border-[var(--border)] bg-[var(--secondary)]/50 hover:bg-[var(--secondary)]"
                )}
              >
                <p className="text-xs font-extrabold text-[var(--foreground)]">Unassigned</p>
                <p className="text-[10.5px] text-[var(--foreground-muted)] mt-0.5">
                  Pick at check-in
                </p>
              </button>

              {availableRooms.map((rm) => {
                const selected = selectedRoomId === rm.id;
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => setSelectedRoomId(rm.id)}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all cursor-pointer relative",
                      selected
                        ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/25"
                        : "border-[var(--border)] bg-[var(--surface)] hover:border-emerald-500/45"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-extrabold text-[var(--foreground)]">
                        Room {rm.room_number}
                      </span>
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      )}
                    </div>
                    {rm.room_name && (
                      <p className="text-[10.5px] text-[var(--foreground-muted)] truncate mt-0.5">
                        {rm.room_name}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={saving || loadingRooms}
            className="px-5"
          >
            {saving ? "Saving..." : "Confirm Room Assignment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
