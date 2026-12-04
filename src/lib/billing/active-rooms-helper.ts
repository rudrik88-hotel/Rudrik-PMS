import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActiveCheckedInRoomSummary } from "./types";

interface StayRoomRow {
  id: string;
  room_id: string | null;
  guest:
    | {
        first_name: string | null;
        last_name: string | null;
        phone: string | null;
      }
    | {
        first_name: string | null;
        last_name: string | null;
        phone: string | null;
      }[]
    | null;
  room:
    | {
        id: string;
        room_number: string;
        room_name: string | null;
        room_type: { name: string | null } | { name: string | null }[] | null;
      }
    | {
        id: string;
        room_number: string;
        room_name: string | null;
        room_type: { name: string | null } | { name: string | null }[] | null;
      }[]
    | null;
}

interface FolioRow {
  id: string;
  stay_id: string;
  folio_number: string;
  currency: string | null;
  folio_charges: { total_amount: number | string | null; voided_at: string | null }[] | null;
  folio_payments: { amount: number | string | null; status: string | null }[] | null;
}

/**
 * Shared typed helper to fetch active checked-in rooms with guest info & live folio balance.
 */
export async function fetchActiveCheckedInRoomsWithSupabase(
  supabase: SupabaseClient,
  propertyId: string
): Promise<{ rooms: ActiveCheckedInRoomSummary[]; error?: string }> {
  if (!propertyId) return { rooms: [] };

  const { data: stays, error } = await supabase
    .from("stays")
    .select(`
      id,
      room_id,
      guest:guests(first_name, last_name, phone),
      room:rooms(id, room_number, room_name, room_type:room_types(name))
    `)
    .eq("property_id", propertyId)
    .eq("status", "CHECKED_IN");

  if (error || !stays) {
    return { rooms: [], error: error?.message || "Failed to load active checked-in rooms." };
  }

  const typedStays = stays as unknown as StayRoomRow[];
  const stayIds = typedStays.map((s) => s.id);
  const { data: folios } = stayIds.length
    ? await supabase
        .from("guest_folios")
        .select(`
          id,
          stay_id,
          folio_number,
          currency,
          folio_charges(total_amount, voided_at),
          folio_payments(amount, status)
        `)
        .eq("property_id", propertyId)
        .in("stay_id", stayIds)
    : { data: [] };

  const folioByStay = new Map<
    string,
    { id: string; folioNumber: string; currency: string; totalCharges: number; totalPaid: number; balanceDue: number }
  >();

  for (const f of (folios || []) as unknown as FolioRow[]) {
    const validCharges = (f.folio_charges || []).filter((c) => !c.voided_at);
    const totalCharges = validCharges.reduce((sum, c) => sum + Number(c.total_amount || 0), 0);
    const totalPaid = (f.folio_payments || [])
      .filter((p) => p.status === "COMPLETED")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    folioByStay.set(f.stay_id, {
      id: f.id,
      folioNumber: f.folio_number,
      currency: f.currency || "INR",
      totalCharges,
      totalPaid,
      balanceDue: Math.max(0, totalCharges - totalPaid),
    });
  }

  const rooms = typedStays
    .map((s) => {
      const room = Array.isArray(s.room) ? s.room[0] : s.room;
      if (!room?.room_number) return null;
      const guest = Array.isArray(s.guest) ? s.guest[0] : s.guest;
      const roomType = Array.isArray(room.room_type) ? room.room_type[0] : room.room_type;
      const guestName = guest
        ? `${guest.first_name || ""} ${guest.last_name || ""}`.trim() || "Guest"
        : "Guest";
      const folio = folioByStay.get(s.id);

      return {
        stayId: s.id,
        roomId: room.id,
        roomNumber: String(room.room_number),
        roomName: room.room_name || null,
        roomTypeName: roomType?.name || null,
        guestName,
        guestPhone: guest?.phone || null,
        folioId: folio?.id || null,
        folioNumber: folio?.folioNumber || null,
        balanceDue: folio?.balanceDue ?? 0,
        totalCharges: folio?.totalCharges ?? 0,
        totalPaid: folio?.totalPaid ?? 0,
        currency: folio?.currency || "INR",
      } satisfies ActiveCheckedInRoomSummary;
    })
    .filter((r): r is ActiveCheckedInRoomSummary => r !== null)
    .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true, sensitivity: "base" }));

  return { rooms };
}
