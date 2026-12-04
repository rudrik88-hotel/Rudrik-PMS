"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { fetchRoomById, fetchFloors, fetchRoomTypes } from "@/lib/rooms/queries";
import { updateRoomAction } from "@/lib/rooms/actions";
import type { Floor, RoomType } from "@/lib/rooms/types";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { ArrowLeft } from "lucide-react";
import {
  RoomEditorForm,
  type RoomEditorFormValues,
} from "@/components/rooms/room-editor-form";
import { invalidateCache } from "@/lib/cache/pms-data-cache";

export default function EditRoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params?.roomId as string;
  const { currentProperty, loading: authLoading } = useAuth();
  const supabase = React.useMemo(() => createClient(), []);
  const activePropertyId = currentProperty?.property_id;

  const [floors, setFloors] = React.useState<Floor[]>([]);
  const [roomTypes, setRoomTypes] = React.useState<RoomType[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [values, setValues] = React.useState<RoomEditorFormValues>({
    roomNumber: "",
    roomName: "",
    roomTypeId: "",
    floorId: "",
    status: "AVAILABLE",
    housekeepingStatus: "CLEAN",
    maxOccupancy: "",
    viewType: "",
    notes: "",
    isActive: true,
  });

  React.useEffect(() => {
    let isMounted = true;

    async function loadData() {
      if (!activePropertyId || !roomId) return;
      setLoading(true);
      setError(null);
      try {
        const [roomData, floorsData, typesData] = await Promise.all([
          fetchRoomById(supabase, activePropertyId, roomId),
          fetchFloors(supabase, activePropertyId),
          fetchRoomTypes(supabase, activePropertyId),
        ]);

        if (isMounted) {
          if (!roomData) {
            setError("Room not found in this property.");
            return;
          }

          setFloors(floorsData);
          setRoomTypes(typesData);

          setValues({
            roomNumber: roomData.room_number,
            roomName: roomData.room_name || "",
            roomTypeId: roomData.room_type_id,
            floorId: roomData.floor_id || "",
            status: roomData.status,
            housekeepingStatus: roomData.housekeeping_status,
            maxOccupancy: roomData.max_occupancy ? roomData.max_occupancy.toString() : "",
            viewType: roomData.view_type || "",
            notes: roomData.notes || "",
            isActive: roomData.is_active,
          });
        }
      } catch (err) {
        console.error("Error loading room data:", err);
        if (isMounted) setError("Failed to load room details.");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (!authLoading && activePropertyId) {
      void loadData();
    }

    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, roomId, supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropertyId || !roomId) return;

    if (!values.roomNumber.trim()) {
      setError("Room number is required.");
      return;
    }

    if (!values.roomTypeId) {
      setError("Room type must be selected.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await updateRoomAction(activePropertyId, roomId, {
        room_number: values.roomNumber.trim(),
        room_name: values.roomName.trim() || null,
        room_type_id: values.roomTypeId,
        floor_id: values.floorId || null,
        status: values.status,
        housekeeping_status: values.housekeepingStatus,
        max_occupancy: values.maxOccupancy ? parseInt(values.maxOccupancy, 10) : null,
        view_type: values.viewType.trim() || null,
        notes: values.notes.trim() || null,
        is_active: values.isActive,
      });

      if (res.success) {
        invalidateCache(activePropertyId, "rooms");
        router.push(`/rooms/${roomId}`);
      } else {
        setError(res.error || "Failed to update room.");
      }
    } catch (err) {
      console.error("Update error:", err);
      setError("An unexpected network error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return <LoadingState message="Loading room editor..." size="lg" />;
  }

  if (error && !values.roomNumber) {
    return (
      <div className="space-y-4">
        <Link href="/rooms">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Inventory
          </Button>
        </Link>
        <ErrorState
          title="Room Not Found"
          description={error}
          onRetry={() => router.push("/rooms")}
          className="stayhub-card"
        />
      </div>
    );
  }

  return (
    <RoomEditorForm
      mode="edit"
      backHref={`/rooms/${roomId}`}
      floors={floors}
      roomTypes={roomTypes}
      values={values}
      onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting}
      error={error}
    />
  );
}
