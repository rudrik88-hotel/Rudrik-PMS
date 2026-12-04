"use client";

import * as React from "react";
import Link from "next/link";
import {
  BadgeIndianRupee,
  BedDouble,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/dashboard/formatters";
import { cn } from "@/lib/utils";
import type { Room, RoomType } from "@/lib/rooms/types";
import {
  enumerateDateRange,
  getLocalTodayDateStr,
  parseIsoDateUTC,
  resolveNightlyRateForDate,
  type RoomRateOverride,
} from "@/lib/rooms/pricing";
import {
  clearRoomRateRangeAction,
  upsertRoomRateRangeAction,
} from "@/lib/rooms/pricing-actions";

interface RoomPricingWorkspaceProps {
  propertyId: string;
  propertyName: string;
  currency: string;
  selectedMonth: string; // YYYY-MM
  onMonthChange: (nextMonth: string) => void;
  roomTypes: RoomType[];
  rooms: Room[];
  overrides: RoomRateOverride[];
  upcomingOverrides: RoomRateOverride[];
  initialRoomTypeId?: string;
  initialRoomId?: string;
  onRefresh: () => void;
}

type DayRulePreset = "ALL" | "WEEKENDS" | "WEEKDAYS";

interface CalendarCell {
  dateStr: string;
  dayNum: number;
  isCurrentMonth: boolean;
  isWeekend: boolean;
}

interface GroupedScheduleRange {
  key: string;
  roomTypeId: string;
  roomId: string | null;
  startDate: string;
  endDate: string;
  nightsCount: number;
  nightlyRate: number;
  label: string | null;
}

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function shiftMonthYm(monthYm: string, deltaMonths: number): string {
  const [y, m] = monthYm.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthYear(monthYm: string): string {
  const [y, m] = monthYm.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 15));
  return dt.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatReadableDate(dateStr: string): string {
  const dt = parseIsoDateUTC(dateStr);
  if (!dt) return dateStr;
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatCompactDate(dateStr: string): string {
  const dt = parseIsoDateUTC(dateStr);
  if (!dt) return dateStr;
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/**
 * Builds a classic 7-column Sun-Sat calendar grid for the given YYYY-MM month.
 */
function buildMonthCalendarCells(monthYm: string): CalendarCell[] {
  const [yStr, mStr] = monthYm.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return [];

  const firstDayDt = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const startWeekday = firstDayDt.getUTCDay(); // 0=Sun..6=Sat
  const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: CalendarCell[] = [];

  // Leading empty/prev-month padding days
  for (let i = startWeekday - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(year, month - 1, -i, 12, 0, 0));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    const wd = dt.getUTCDay();
    cells.push({
      dateStr: `${y}-${m}-${d}`,
      dayNum: dt.getUTCDate(),
      isCurrentMonth: false,
      isWeekend: wd === 0 || wd === 6,
    });
  }

  // Actual days of the month
  for (let d = 1; d <= totalDays; d++) {
    const dt = new Date(Date.UTC(year, month - 1, d, 12, 0, 0));
    const wd = dt.getUTCDay();
    cells.push({
      dateStr: `${yStr}-${mStr}-${String(d).padStart(2, "0")}`,
      dayNum: d,
      isCurrentMonth: true,
      isWeekend: wd === 0 || wd === 6,
    });
  }

  // Trailing next-month padding to finish the last week cleanly
  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const needed = 7 - remainder;
    for (let i = 1; i <= needed; i++) {
      const dt = new Date(Date.UTC(year, month, i, 12, 0, 0));
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      const wd = dt.getUTCDay();
      cells.push({
        dateStr: `${y}-${m}-${d}`,
        dayNum: dt.getUTCDate(),
        isCurrentMonth: false,
        isWeekend: wd === 0 || wd === 6,
      });
    }
  }

  return cells;
}

/**
 * Merges consecutive daily overrides with identical rate, scope, and label
 * into clean human-readable date ranges (e.g. "10 Dec – 25 Dec (16 nights)").
 */
function groupConsecutiveOverrides(
  overrides: ReadonlyArray<RoomRateOverride>
): GroupedScheduleRange[] {
  const sorted = [...overrides].sort((a, b) => {
    if (a.room_type_id !== b.room_type_id) {
      return a.room_type_id.localeCompare(b.room_type_id);
    }
    const rA = a.room_id || "";
    const rB = b.room_id || "";
    if (rA !== rB) return rA.localeCompare(rB);
    return a.rate_date.localeCompare(b.rate_date);
  });

  const groups: GroupedScheduleRange[] = [];

  for (const ov of sorted) {
    const last = groups[groups.length - 1];
    if (last) {
      const prevDt = parseIsoDateUTC(last.endDate);
      const currDt = parseIsoDateUTC(ov.rate_date);
      const diffDays =
        prevDt && currDt
          ? Math.round((currDt.getTime() - prevDt.getTime()) / 86_400_000)
          : 99;

      if (
        diffDays === 1 &&
        last.roomTypeId === ov.room_type_id &&
        last.roomId === ov.room_id &&
        last.nightlyRate === ov.nightly_rate &&
        (last.label || null) === (ov.label || null)
      ) {
        last.endDate = ov.rate_date;
        last.nightsCount += 1;
        continue;
      }
    }

    groups.push({
      key: `${ov.room_type_id}:${ov.room_id || "cat"}:${ov.rate_date}`,
      roomTypeId: ov.room_type_id,
      roomId: ov.room_id,
      startDate: ov.rate_date,
      endDate: ov.rate_date,
      nightsCount: 1,
      nightlyRate: ov.nightly_rate,
      label: ov.label || null,
    });
  }

  return groups.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function RoomPricingWorkspace({
  propertyId,
  propertyName,
  currency,
  selectedMonth,
  onMonthChange,
  roomTypes,
  rooms,
  overrides,
  upcomingOverrides,
  initialRoomTypeId,
  initialRoomId,
  onRefresh,
}: RoomPricingWorkspaceProps) {
  const { success, error: toastError } = useToast();
  const todayStr = getLocalTodayDateStr();

  // Merge month overrides + upcoming overrides so calendar always reflects latest saves cleanly
  const allKnownOverrides = React.useMemo(() => {
    const map = new Map<string, RoomRateOverride>();
    for (const ov of upcomingOverrides) map.set(ov.id, ov);
    for (const ov of overrides) map.set(ov.id, ov);
    return Array.from(map.values());
  }, [overrides, upcomingOverrides]);

  // Step 1 selection: Room Category + optional Specific Room
  const [selectedRoomTypeId, setSelectedRoomTypeId] = React.useState<string>(() => {
    if (initialRoomTypeId && roomTypes.some((rt) => rt.id === initialRoomTypeId)) {
      return initialRoomTypeId;
    }
    return roomTypes[0]?.id || "";
  });
  const [selectedRoomId, setSelectedRoomId] = React.useState<string>(initialRoomId || "");

  const activeCategory = React.useMemo(
    () => roomTypes.find((rt) => rt.id === selectedRoomTypeId) || roomTypes[0],
    [roomTypes, selectedRoomTypeId]
  );
  const effectiveRoomTypeId = activeCategory?.id || "";

  const categoryRooms = React.useMemo(
    () => rooms.filter((r) => r.room_type_id === effectiveRoomTypeId),
    [rooms, effectiveRoomTypeId]
  );
  const activeRoom = React.useMemo(
    () => (selectedRoomId ? categoryRooms.find((r) => r.id === selectedRoomId) || null : null),
    [categoryRooms, selectedRoomId]
  );

  // Step 2 & 3: Selected Date / Date Range + Price input
  const [selectionMode, setSelectionMode] = React.useState<"SINGLE" | "RANGE">("RANGE");
  const [startDate, setStartDate] = React.useState<string>(todayStr);
  const [endDate, setEndDate] = React.useState<string>(todayStr);
  const [awaitingEndClick, setAwaitingEndClick] = React.useState(false);

  const [priceInput, setPriceInput] = React.useState<string>(() =>
    activeCategory ? String(activeCategory.base_rate) : ""
  );
  const [dayPreset, setDayPreset] = React.useState<DayRulePreset>("ALL");
  const [occasionLabel, setOccasionLabel] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);

  const daysOfWeekFilter = React.useMemo<number[] | undefined>(() => {
    if (dayPreset === "WEEKENDS") return [5, 6, 0]; // Fri, Sat, Sun
    if (dayPreset === "WEEKDAYS") return [1, 2, 3, 4]; // Mon - Thu
    return undefined;
  }, [dayPreset]);

  const matchingDates = React.useMemo(
    () => enumerateDateRange(startDate, endDate, daysOfWeekFilter),
    [startDate, endDate, daysOfWeekFilter]
  );

  const matchingDateSet = React.useMemo(() => new Set(matchingDates), [matchingDates]);

  // Quick 8-month navigation strip starting from current month
  const quickMonths = React.useMemo(() => {
    const baseYm = todayStr.slice(0, 7);
    const items: Array<{ ym: string; label: string }> = [];
    for (let i = 0; i < 8; i++) {
      const ym = shiftMonthYm(baseYm, i);
      const [y, m] = ym.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, 15));
      items.push({
        ym,
        label: dt.toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        }),
      });
    }
    return items;
  }, [todayStr]);

  const calendarCells = React.useMemo(
    () => buildMonthCalendarCells(selectedMonth),
    [selectedMonth]
  );

  const selectCategory = (rt: RoomType) => {
    setSelectedRoomTypeId(rt.id);
    setSelectedRoomId("");
    const currentResolved = resolveNightlyRateForDate(
      Number(rt.base_rate || 0),
      allKnownOverrides,
      rt.id,
      startDate,
      null
    );
    setPriceInput(String(currentResolved.rate));
    setOccasionLabel(currentResolved.label || "");
  };

  const selectSpecificRoom = (roomId: string) => {
    setSelectedRoomId(roomId);
    if (!activeCategory) return;
    const resolved = resolveNightlyRateForDate(
      Number(activeCategory.base_rate || 0),
      allKnownOverrides,
      activeCategory.id,
      startDate,
      roomId || null
    );
    setPriceInput(String(resolved.rate));
    setOccasionLabel(resolved.label || "");
  };

  const handleCalendarDayClick = (dateStr: string) => {
    // If clicking a day from adjacent month, jump view smoothly
    const clickedMonth = dateStr.slice(0, 7);
    if (clickedMonth !== selectedMonth) {
      onMonthChange(clickedMonth);
    }

    if (selectionMode === "SINGLE") {
      setStartDate(dateStr);
      setEndDate(dateStr);
      setAwaitingEndClick(false);
      if (activeCategory) {
        const resolved = resolveNightlyRateForDate(
          Number(activeCategory.base_rate || 0),
          allKnownOverrides,
          activeCategory.id,
          dateStr,
          activeRoom?.id || null
        );
        setPriceInput(String(resolved.rate));
        setOccasionLabel(resolved.label || "");
      }
      return;
    }

    // RANGE mode: 1st click sets Start Date, 2nd click completes End Date
    if (!awaitingEndClick) {
      setStartDate(dateStr);
      setEndDate(dateStr);
      setAwaitingEndClick(true);
      if (activeCategory) {
        const resolved = resolveNightlyRateForDate(
          Number(activeCategory.base_rate || 0),
          allKnownOverrides,
          activeCategory.id,
          dateStr,
          activeRoom?.id || null
        );
        setPriceInput(String(resolved.rate));
        setOccasionLabel(resolved.label || "");
      }
    } else {
      const [fromD, toD] =
        dateStr >= startDate ? [startDate, dateStr] : [dateStr, startDate];
      setStartDate(fromD);
      setEndDate(toD);
      setAwaitingEndClick(false);
    }
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveRoomTypeId) {
      toastError("Choose a Room Category", "Select a room category first.");
      return;
    }
    if (matchingDates.length === 0) {
      toastError("Select Dates", "Choose valid From and To dates.");
      return;
    }
    const priceNum = Number(priceInput);
    if (priceInput.trim() === "" || !Number.isFinite(priceNum) || priceNum < 0) {
      toastError("Enter a Valid Price", "Please enter a valid room price (₹).");
      return;
    }

    setSaving(true);
    try {
      const res = await upsertRoomRateRangeAction({
        propertyId,
        roomTypeId: effectiveRoomTypeId,
        roomId: activeRoom?.id || null,
        startDate,
        endDate,
        mode: "FIXED",
        value: priceNum,
        daysOfWeek: daysOfWeekFilter,
        label: occasionLabel.trim() || undefined,
      });

      if (!res.success) {
        toastError("Could Not Save Price", res.error || "Please try again.");
        return;
      }

      const startMonth = startDate.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(startMonth) && startMonth !== selectedMonth) {
        onMonthChange(startMonth);
      }

      const targetName = activeRoom
        ? `Room ${activeRoom.room_number}`
        : activeCategory?.name || "Room Category";

      success(
        "Room Price Saved!",
        `${targetName} set to ${formatCurrency(priceNum, currency)}/night for ${
          matchingDates.length === 1
            ? formatReadableDate(startDate)
            : `${formatCompactDate(startDate)} – ${formatCompactDate(endDate)} (${matchingDates.length} nights)`
        }.`
      );
      setAwaitingEndClick(false);
      onRefresh();
    } catch (err) {
      toastError("Error", err instanceof Error ? err.message : "Failed to save room pricing.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetSelectedDates = async () => {
    if (!effectiveRoomTypeId || matchingDates.length === 0) return;
    setSaving(true);
    try {
      const res = await clearRoomRateRangeAction({
        propertyId,
        roomTypeId: effectiveRoomTypeId,
        roomId: activeRoom?.id || null,
        startDate,
        endDate,
        daysOfWeek: daysOfWeekFilter,
      });

      if (!res.success) {
        toastError("Reset Failed", res.error || "Could not reset selected dates.");
        return;
      }

      if (activeCategory) {
        setPriceInput(String(activeCategory.base_rate));
        setOccasionLabel("");
      }
      success(
        "Reset to Normal Price",
        `Selected dates reverted to ${formatCurrency(activeCategory?.base_rate || 0, currency)}/night.`
      );
      onRefresh();
    } catch (err) {
      toastError("Error", err instanceof Error ? err.message : "Failed to reset.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteScheduleGroup = async (group: GroupedScheduleRange) => {
    setSaving(true);
    try {
      const res = await clearRoomRateRangeAction({
        propertyId,
        roomTypeId: group.roomTypeId,
        roomId: group.roomId,
        startDate: group.startDate,
        endDate: group.endDate,
      });
      if (!res.success) {
        toastError("Remove Failed", res.error || "Could not remove custom price.");
        return;
      }
      success(
        "Price Rule Removed",
        `Restored normal base price for ${formatCompactDate(group.startDate)}${
          group.endDate !== group.startDate ? ` – ${formatCompactDate(group.endDate)}` : ""
        }.`
      );
      onRefresh();
    } catch (err) {
      toastError("Error", err instanceof Error ? err.message : "Failed to delete rule.");
    } finally {
      setSaving(false);
    }
  };

  // Grouped readable saved schedules for current & future dates
  const groupedSchedules = React.useMemo(
    () => groupConsecutiveOverrides(allKnownOverrides),
    [allKnownOverrides]
  );

  const baseRateNum = Number(activeCategory?.base_rate || 0);

  return (
    <div className="space-y-6">
      {/* ── SIMPLE HERO HEADER ── */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-2xl)] px-6 sm:px-7 py-6 border border-white/10"
        style={{
          background: "linear-gradient(155deg, #18080C 0%, #240C13 55%, #4A1522 100%)",
          boxShadow: "0 14px 40px rgba(13,24,48,0.20)",
        }}
      >
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border mb-2.5"
              style={{
                color: "var(--brand-gold)",
                borderColor: "rgba(214,168,90,0.35)",
                background: "rgba(214,168,90,0.12)",
              }}
            >
              <BadgeIndianRupee className="h-3 w-3" />
              Room Pricing • {propertyName}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Set Room Prices by Date
            </h1>
            <p className="text-white/75 text-sm mt-1 max-w-2xl">
              Pick a room category, click any dates on the calendar (like 10 Dec or 10 Dec – 25 Dec), and save the nightly price. Prices automatically sync with Rooms and Bookings.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Link href="/rooms">
              <Button
                variant="ghost"
                size="md"
                className="text-white/90 hover:text-white hover:bg-white/10 border border-white/20 h-10"
              >
                <BedDouble className="h-4 w-4 mr-1.5" />
                Back to Rooms
              </Button>
            </Link>
            <Link href="/rooms/types">
              <Button
                variant="ghost"
                size="md"
                className="text-white/90 hover:text-white hover:bg-white/10 border border-white/20 h-10"
              >
                Normal Base Prices
              </Button>
            </Link>
            <Link href="/bookings/new">
              <Button
                variant="primary"
                size="md"
                className="h-10 px-4 bg-[#E6CA8B] text-[#18080C] hover:bg-[#D4AF37] font-bold"
              >
                <Calendar className="h-4 w-4 mr-1.5" />
                New Booking
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* ── STEP 1: CHOOSE WHICH ROOM TYPE / ROOM YOU ARE PRICING ── */}
      <div className="stayhub-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="h-6 w-6 rounded-full bg-[#18080C] text-[#E6CA8B] text-xs font-black flex items-center justify-center">
              1
            </span>
            <h2 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
              Choose Room Category
            </h2>
          </div>
          <span className="text-xs text-[var(--foreground-muted)]">
            Showing calendar for:{" "}
            <strong className="text-[var(--foreground)]">
              {activeRoom ? `Room ${activeRoom.room_number} (${activeCategory?.name})` : `${activeCategory?.name || ""} (All Rooms)`}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {roomTypes.map((rt) => {
            const isSelected = rt.id === effectiveRoomTypeId;
            const count = rooms.filter((r) => r.room_type_id === rt.id).length;
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => selectCategory(rt)}
                className={cn(
                  "p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3",
                  isSelected
                    ? "bg-[#18080C] text-white border-[#D4AF37] shadow-md ring-2 ring-[#D4AF37]/30"
                    : "bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:border-amber-500/60"
                )}
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{rt.name}</p>
                  <p
                    className={cn(
                      "text-xs mt-0.5",
                      isSelected ? "text-white/75" : "text-[var(--foreground-muted)]"
                    )}
                  >
                    {count} room{count === 1 ? "" : "s"} in hotel
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={cn(
                      "text-[10px] uppercase tracking-wider font-bold block",
                      isSelected ? "text-[#E6CA8B]" : "text-[var(--foreground-muted)]"
                    )}
                  >
                    Normal Price
                  </span>
                  <span className="text-sm font-black tabular-nums">
                    {formatCurrency(rt.base_rate, currency)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Optional single room selector */}
        {categoryRooms.length > 0 && (
          <div className="pt-2 border-t border-[var(--border)] flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[var(--foreground-muted)] mr-1">
              Apply to:
            </span>
            <button
              type="button"
              onClick={() => selectSpecificRoom("")}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer",
                selectedRoomId === ""
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-[var(--background)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
              )}
            >
              All {activeCategory?.name}s ({categoryRooms.length})
            </button>
            {categoryRooms.map((rm) => (
              <button
                key={rm.id}
                type="button"
                onClick={() => selectSpecificRoom(rm.id)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer",
                  selectedRoomId === rm.id
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:border-emerald-500/50"
                )}
              >
                Only Room {rm.room_number}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── MAIN 2-COLUMN WORKSPACE: CALENDAR (LEFT) + SIMPLE PRICE BOX (RIGHT) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* STEP 2: STANDARD 7-DAY MONTHLY CALENDAR */}
        <div className="xl:col-span-7 stayhub-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-[#18080C] text-[#E6CA8B] text-xs font-black flex items-center justify-center">
                2
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                  Click Dates on Calendar
                </h2>
                <p className="text-xs text-[var(--foreground-muted)]">
                  {selectionMode === "SINGLE"
                    ? "Click any single date (e.g. 10 Dec or 15 Dec) to change its price."
                    : awaitingEndClick
                    ? `Now click your END date (started at ${formatCompactDate(startDate)}).`
                    : "Click a Start date and End date (e.g. 10 Dec then 25 Dec) to highlight a range."}
                </p>
              </div>
            </div>

            {/* Single Day vs Date Range Switch */}
            <div className="inline-flex p-1 rounded-xl bg-[var(--secondary)] text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectionMode("SINGLE");
                  setEndDate(startDate);
                  setAwaitingEndClick(false);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition cursor-pointer",
                  selectionMode === "SINGLE"
                    ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs"
                    : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
                )}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectionMode("RANGE");
                  setAwaitingEndClick(false);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition cursor-pointer",
                  selectionMode === "RANGE"
                    ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs"
                    : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
                )}
              >
                Date Range
              </button>
            </div>
          </div>

          {/* Month Controls + Quick Jump Pills */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => onMonthChange(shiftMonthYm(selectedMonth, -1))}
                  className="h-9 w-9"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-3 py-1.5 text-sm font-black text-[var(--foreground)] min-w-[145px] text-center">
                  {formatMonthYear(selectedMonth)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => onMonthChange(shiftMonthYm(selectedMonth, 1))}
                  className="h-9 w-9"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) onMonthChange(e.target.value);
                }}
                className="h-9 w-40 text-xs font-semibold"
                aria-label="Jump to any future month"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {quickMonths.map((qm) => (
                <button
                  key={qm.ym}
                  type="button"
                  onClick={() => onMonthChange(qm.ym)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap border transition cursor-pointer",
                    qm.ym === selectedMonth
                      ? "bg-[#18080C] text-[#E6CA8B] border-[#D4AF37]/40"
                      : "bg-[var(--background)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
                  )}
                >
                  {qm.label}
                </button>
              ))}
            </div>
          </div>

          {/* Standard 7-Column Calendar */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                const resolved = activeCategory
                  ? resolveNightlyRateForDate(
                      baseRateNum,
                      allKnownOverrides,
                      activeCategory.id,
                      cell.dateStr,
                      activeRoom?.id || null
                    )
                  : { rate: 0, isOverride: false, scope: "BASE" as const, label: null };

                const isSelected = matchingDateSet.has(cell.dateStr);
                const isToday = cell.dateStr === todayStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => handleCalendarDayClick(cell.dateStr)}
                    className={cn(
                      "min-h-[68px] p-2 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer",
                      !cell.isCurrentMonth && "opacity-40",
                      isSelected
                        ? "bg-amber-500 text-slate-950 border-amber-600 shadow-sm ring-2 ring-amber-400/50"
                        : resolved.isOverride
                        ? "bg-amber-500/12 border-amber-500/55 hover:border-amber-500 text-[var(--foreground)]"
                        : "bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]/50 text-[var(--foreground)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={cn(
                          "text-xs font-black",
                          isToday &&
                            !isSelected &&
                            "px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px]"
                        )}
                      >
                        {cell.dayNum}
                      </span>
                      {resolved.isOverride && !isSelected && (
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full",
                            resolved.scope === "ROOM" ? "bg-emerald-500" : "bg-amber-500"
                          )}
                          title={resolved.label || "Custom price set"}
                        />
                      )}
                    </div>

                    <div className="space-y-0.5">
                      <span
                        className={cn(
                          "text-[11px] font-extrabold tabular-nums block leading-none",
                          isSelected
                            ? "text-slate-950"
                            : resolved.isOverride
                            ? "text-amber-700 dark:text-amber-300"
                            : "text-[var(--foreground-muted)]"
                        )}
                      >
                        ₹{Math.round(resolved.rate).toLocaleString("en-IN")}
                      </span>
                      {resolved.label && (
                        <span
                          className={cn(
                            "text-[9px] font-bold truncate block leading-tight",
                            isSelected
                              ? "text-slate-900"
                              : "text-amber-700/80 dark:text-amber-300/80"
                          )}
                        >
                          {resolved.label}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-[var(--foreground-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-amber-500 inline-block" />
                Currently Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-amber-500/20 border border-amber-500/60 inline-block" />
                Custom Price Set
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[var(--background)] border border-[var(--border)] inline-block" />
                Normal Base Price ({formatCurrency(baseRateNum, currency)})
              </span>
            </div>
          </div>
        </div>

        {/* STEP 3: SIMPLE SET PRICE PANEL + PLAIN-ENGLISH SAVED RULES */}
        <div className="xl:col-span-5 space-y-5">
          <form onSubmit={handleSaveRates} className="stayhub-card p-5 space-y-4 border-t-4 border-t-amber-500">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-[#18080C] text-[#E6CA8B] text-xs font-black flex items-center justify-center">
                3
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                  Enter Price &amp; Save
                </h2>
                <p className="text-xs text-[var(--foreground-muted)]">
                  For{" "}
                  <strong>
                    {activeRoom ? `Room ${activeRoom.room_number}` : activeCategory?.name}
                  </strong>
                </p>
              </div>
            </div>

            {/* Selected Dates Summary + Direct Date Pickers */}
            <div className="p-3.5 rounded-xl bg-[var(--secondary)]/60 border border-[var(--border)] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--foreground-muted)] flex items-center gap-1.5">
                  <MousePointerClick className="h-3.5 w-3.5 text-amber-500" />
                  Selected Dates
                </span>
                <span className="font-black text-[var(--foreground)]">
                  {matchingDates.length === 1
                    ? formatReadableDate(startDate)
                    : `${formatCompactDate(startDate)} – ${formatCompactDate(endDate)} (${matchingDates.length} nights)`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <Label className="text-[11px]">From Date</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStartDate(val);
                      if (selectionMode === "SINGLE" || val > endDate) {
                        setEndDate(val);
                      }
                      const ym = val.slice(0, 7);
                      if (/^\d{4}-\d{2}$/.test(ym) && ym !== selectedMonth) {
                        onMonthChange(ym);
                      }
                    }}
                    className="h-9 text-xs font-semibold bg-[var(--background)]"
                    required
                  />
                </div>
                <div>
                  <Label className="text-[11px]">To Date</Label>
                  <Input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => {
                      setSelectionMode("RANGE");
                      setEndDate(e.target.value);
                    }}
                    className="h-9 text-xs font-semibold bg-[var(--background)]"
                    required
                  />
                </div>
              </div>

              {selectionMode === "RANGE" && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  {(
                    [
                      { id: "ALL", label: "All Days" },
                      { id: "WEEKENDS", label: "Weekends (Fri–Sun)" },
                      { id: "WEEKDAYS", label: "Weekdays (Mon–Thu)" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDayPreset(opt.id)}
                      className={cn(
                        "flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer",
                        dayPreset === opt.id
                          ? "bg-[var(--card)] text-[var(--foreground)] border-amber-500 shadow-2xs"
                          : "bg-transparent text-[var(--foreground-muted)] border-transparent hover:text-[var(--foreground)]"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Nightly Price Input + Easy Quick-Adjust Buttons */}
            <div className="space-y-2">
              <Label required>New Nightly Price ({currency})</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder={String(baseRateNum)}
                className="h-11 text-lg font-black tabular-nums"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: `Normal (₹${baseRateNum})`, val: baseRateNum },
                  { label: "+₹500", val: baseRateNum + 500 },
                  { label: "+₹1,000", val: baseRateNum + 1000 },
                  { label: "+₹2,000", val: baseRateNum + 2000 },
                  { label: "-₹500", val: Math.max(0, baseRateNum - 500) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setPriceInput(String(preset.val))}
                    className="px-2.5 py-1 rounded-lg bg-[var(--secondary)] hover:bg-[var(--border)]/70 text-[11px] font-bold text-[var(--foreground)] transition cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Occasion Note */}
            <div>
              <Label>Occasion / Note (Optional)</Label>
              <Input
                type="text"
                placeholder="e.g. Christmas Week, New Year, Weekend Special"
                value={occasionLabel}
                onChange={(e) => setOccasionLabel(e.target.value)}
                className="h-9.5 text-xs"
              />
            </div>

            {/* Clear Action Buttons */}
            <div className="space-y-2 pt-1">
              <Button
                type="submit"
                variant="primary"
                disabled={saving || matchingDates.length === 0}
                className="w-full h-11 text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving Price...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Save {formatCurrency(Number(priceInput) || 0, currency)}/night for {matchingDates.length}{" "}
                    {matchingDates.length === 1 ? "Night" : "Nights"}
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={saving || matchingDates.length === 0}
                onClick={handleResetSelectedDates}
                className="w-full h-9 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                Reset Selected Dates to Normal Price ({formatCurrency(baseRateNum, currency)})
              </Button>
            </div>
          </form>

          {/* SAVED PRICE SCHEDULES (GROUPED IN PLAIN ENGLISH) */}
          <div className="stayhub-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Active Custom Price Schedules ({groupedSchedules.length})
              </h3>
            </div>

            {groupedSchedules.length === 0 ? (
              <p className="text-xs text-[var(--foreground-muted)] py-4 text-center">
                No custom date prices yet. Everything uses the normal category prices above.
              </p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin">
                {groupedSchedules.map((grp) => {
                  const rt = roomTypes.find((r) => r.id === grp.roomTypeId);
                  const rm = grp.roomId ? rooms.find((r) => r.id === grp.roomId) : null;
                  const targetLabel = rm
                    ? `Room ${rm.room_number} (${rt?.name || ""})`
                    : rt?.name || "Room Category";

                  return (
                    <div
                      key={grp.key}
                      className="p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] flex items-center justify-between gap-3 text-xs hover:border-amber-500/40 transition"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoomTypeId(grp.roomTypeId);
                          setSelectedRoomId(grp.roomId || "");
                          setStartDate(grp.startDate);
                          setEndDate(grp.endDate);
                          setSelectionMode(grp.nightsCount > 1 ? "RANGE" : "SINGLE");
                          setPriceInput(String(grp.nightlyRate));
                          setOccasionLabel(grp.label || "");
                          onMonthChange(grp.startDate.slice(0, 7));
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-[var(--foreground)]">
                            {grp.startDate === grp.endDate
                              ? formatReadableDate(grp.startDate)
                              : `${formatCompactDate(grp.startDate)} – ${formatReadableDate(grp.endDate)}`}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--secondary)] text-[var(--foreground-muted)]">
                            {grp.nightsCount} {grp.nightsCount === 1 ? "night" : "nights"}
                          </span>
                          {grp.label && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              {grp.label}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--foreground-muted)] truncate mt-0.5">
                          {targetLabel}
                        </p>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-amber-600 dark:text-amber-400 tabular-nums">
                          {formatCurrency(grp.nightlyRate, currency)}/nt
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteScheduleGroup(grp)}
                          disabled={saving}
                          className="p-1.5 rounded-lg text-[var(--foreground-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Remove this price schedule"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── BOTTOM SECTION: CONNECTED ROOMS OVERVIEW ── */}
      <div className="stayhub-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)] flex-wrap">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-[var(--primary)]" />
              All Rooms — Live Today&apos;s Price ({rooms.length} Rooms)
            </h3>
            <p className="text-xs text-[var(--foreground-muted)]">
              Today&apos;s prices automatically appear on the Rooms page, Front Desk Walk-In check-in, and Reservations.
            </p>
          </div>
          <Link href="/rooms">
            <Button variant="outline" size="sm" className="text-xs h-8">
              Go to Rooms Page
              <ExternalLink className="h-3 w-3 ml-1.5" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {rooms.map((rm) => {
            const base = Number(rm.room_type?.base_rate || 0);
            const todayRate = resolveNightlyRateForDate(
              base,
              allKnownOverrides,
              rm.room_type_id,
              todayStr,
              rm.id
            );

            return (
              <button
                key={rm.id}
                type="button"
                onClick={() => {
                  setSelectedRoomTypeId(rm.room_type_id);
                  setSelectedRoomId(rm.id);
                  setPriceInput(String(todayRate.rate));
                  setOccasionLabel(todayRate.label || "");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={cn(
                  "p-3 rounded-xl border text-left transition cursor-pointer",
                  selectedRoomId === rm.id
                    ? "bg-emerald-500/10 border-emerald-500 ring-1 ring-emerald-500"
                    : "bg-[var(--background)] border-[var(--border)] hover:border-amber-500/50"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-black text-xs text-[var(--foreground)]">
                    Room {rm.room_number}
                  </span>
                  {todayRate.isOverride && (
                    <span className="h-2 w-2 rounded-full bg-amber-500" title="Custom rate active today" />
                  )}
                </div>
                <p className="text-[10px] text-[var(--foreground-muted)] truncate mt-0.5">
                  {rm.room_type?.name || "Room"}
                </p>
                <p className="text-xs font-extrabold text-[var(--foreground)] mt-1.5 tabular-nums">
                  {formatCurrency(todayRate.rate, currency)}
                  <span className="text-[9.5px] font-normal text-[var(--foreground-muted)]">/nt</span>
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
