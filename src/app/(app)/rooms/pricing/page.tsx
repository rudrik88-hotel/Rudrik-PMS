"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BedDouble } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { invalidateCache } from "@/lib/cache/pms-data-cache";
import { createClient } from "@/lib/supabase/client";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { RoomPricingWorkspace } from "@/components/rooms/room-pricing-workspace";
import {
  fetchRoomPricingWorkspace,
  getLocalTodayDateStr,
  type RoomRateOverride,
} from "@/lib/rooms/pricing";
import type { Room, RoomType } from "@/lib/rooms/types";

function getMonthBounds(monthYm: string): { fromDate: string; toDate: string } {
  const [yStr, mStr] = monthYm.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    fromDate: `${yStr}-${mStr}-01`,
    toDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

export default function RoomPricingPage() {
  return (
    <RoutePermissionGuard permission="rooms.view" moduleName="Room Pricing">
      <React.Suspense fallback={<LoadingState message="Loading room pricing calendar..." size="lg" />}>
        <RoomPricingContent />
      </React.Suspense>
    </RoutePermissionGuard>
  );
}

function RoomPricingContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const initialRoomTypeId = searchParams.get("roomTypeId") || undefined;
  const initialRoomId = searchParams.get("roomId") || undefined;

  const activePropertyId = currentProperty?.property_id;
  const propertyName = currentProperty?.property_name || "Hotel Branch";
  const currency = currentProperty?.currency || "INR";

  const supabase = React.useMemo(() => createClient(), []);
  const [selectedMonth, setSelectedMonth] = React.useState<string>(() =>
    getLocalTodayDateStr().slice(0, 7)
  );
  const [roomTypes, setRoomTypes] = React.useState<RoomType[]>([]);
  const [rooms, setRooms] = React.useState<Room[]>([]);
  const [overrides, setOverrides] = React.useState<RoomRateOverride[]>([]);
  const [upcomingOverrides, setUpcomingOverrides] = React.useState<RoomRateOverride[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadWorkspace = React.useCallback(async () => {
    if (!activePropertyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { fromDate, toDate } = getMonthBounds(selectedMonth);
      const data = await fetchRoomPricingWorkspace(
        supabase,
        activePropertyId,
        fromDate,
        toDate
      );
      setRoomTypes(data.roomTypes);
      setRooms(data.rooms);
      setOverrides(data.overrides);
      setUpcomingOverrides(data.upcomingOverrides);
    } catch (err) {
      console.error("Failed to load room pricing:", err);
      setError("Failed to load room pricing schedule. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [activePropertyId, selectedMonth, supabase]);

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      void Promise.resolve().then(() => {
        if (isMounted) void loadWorkspace();
      });
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, loadWorkspace]);

  if (authLoading || (loading && roomTypes.length === 0)) {
    return <LoadingState message="Loading room pricing calendar..." size="lg" />;
  }

  if (!currentProperty) {
    return (
      <EmptyState
        icon={<BedDouble className="h-12 w-12 text-[var(--primary)]" />}
        title="No Active Property Selected"
        description="Please select an active hotel branch to configure room pricing."
        className="stayhub-card p-10 max-w-lg mx-auto my-12"
      />
    );
  }

  if (error && roomTypes.length === 0) {
    return <ErrorState description={error} onRetry={() => void loadWorkspace()} />;
  }

  if (roomTypes.length === 0) {
    return (
      <div className="stayhub-card p-10 max-w-lg mx-auto my-12 text-center space-y-3">
        <BedDouble className="h-10 w-10 text-[var(--primary)] mx-auto" />
        <h2 className="text-lg font-bold text-[var(--foreground)]">
          Create Room Categories First
        </h2>
        <p className="text-xs text-[var(--foreground-muted)]">
          Add room categories in Room Types to unlock date-wise and date-range room pricing.
        </p>
        <Link
          href="/rooms/types"
          className="inline-flex items-center px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-bold"
        >
          Configure Room Types
        </Link>
      </div>
    );
  }

  return (
    <RoomPricingWorkspace
      propertyId={activePropertyId!}
      propertyName={propertyName}
      currency={currency}
      selectedMonth={selectedMonth}
      onMonthChange={setSelectedMonth}
      roomTypes={roomTypes}
      rooms={rooms}
      overrides={overrides}
      upcomingOverrides={upcomingOverrides}
      initialRoomTypeId={initialRoomTypeId}
      initialRoomId={initialRoomId}
      onRefresh={() => {
        if (activePropertyId) {
          invalidateCache(activePropertyId, "rooms");
        }
        void loadWorkspace();
      }}
    />
  );
}
