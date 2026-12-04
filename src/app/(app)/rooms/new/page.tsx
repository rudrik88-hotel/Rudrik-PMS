"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { fetchFloors, fetchRoomTypes } from "@/lib/rooms/queries";
import { createRoomAction } from "@/lib/rooms/actions";
import type { Floor, RoomType } from "@/lib/rooms/types";
import { LoadingState } from "@/components/ui/states";
import {
  RoomEditorForm,
  type RoomEditorFormValues,
} from "@/components/rooms/room-editor-form";
import { invalidateCache } from "@/lib/cache/pms-data-cache";

export default function NewRoomPage() {
  const router = useRouter();
  const { currentProperty, loading: authLoading } = useAuth();
  const supabase = React.useMemo(() => createClient(), []);
  const activePropertyId = currentProperty?.property_id;

  const [floors, setFloors] = React.useState<Floor[]>([]);
  const [roomTypes, setRoomTypes] = React.useState<RoomType[]>([]);
  const [loadingDependencies, setLoadingDependencies] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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

    async function loadDeps() {
      if (!activePropertyId) return;
      try {
        const [floorsData, typesData] = await Promise.all([
          fetchFloors(supabase, activePropertyId),
          fetchRoomTypes(supabase, activePropertyId),
        ]);
        if (isMounted) {
          setFloors(floorsData);
          setRoomTypes(typesData);
          if (typesData.length > 0) {
            setValues((prev) => ({
              ...prev,
              roomTypeId: prev.roomTypeId || typesData[0].id,
            }));
          }
        }
      } catch (err) {
        console.error("Error loading room dependencies:", err);
      } finally {
        if (isMounted) setLoadingDependencies(false);
      }
    }

    if (!authLoading && activePropertyId) {
      void loadDeps();
    }

    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropertyId) return;

    if (!values.roomNumber.trim()) {
      setError("Please provide a room number.");
      return;
    }

    if (!values.roomTypeId) {
      setError("Please select a room type. Configure a room type first if none exist.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await createRoomAction(activePropertyId, {
        room_number: values.roomNumber.trim(),
        room_name: values.roomName.trim() || null,
        room_type_id: values.roomTypeId,
        floor_id: values.floorId || null,
        status: values.status,
        housekeeping_status: values.housekeepingStatus,
        max_occupancy: values.maxOccupancy ? parseInt(values.maxOccupancy, 10) : null,
        view_type: values.viewType.trim() || null,
        notes: values.notes.trim() || null,
        is_active: true,
      });

      if (res.success) {
        invalidateCache(activePropertyId, "rooms");
        router.push("/rooms");
      } else {
        setError(res.error || "Failed to create room.");
      }
    } catch (err) {
      console.error("Submission error:", err);
      setError("An unexpected network error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || loadingDependencies) {
    return <LoadingState message="Loading room setup form..." size="lg" />;
  }

  return (
    <RoomEditorForm
      mode="create"
      backHref="/rooms"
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
