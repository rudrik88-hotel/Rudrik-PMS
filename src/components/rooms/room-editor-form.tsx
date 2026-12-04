"use client";

import * as React from "react";
import Link from "next/link";
import {
  BedDouble,
  CheckCircle2,
  Eye,
  Layers,
  Save,
  Sparkles,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  ChoicePillGroup,
  FormErrorBanner,
  FormHeroBanner,
  FormSectionCard,
  type PillOption,
} from "@/components/ui/form-shell";
import type {
  Floor,
  RoomHousekeepingStatus,
  RoomOperationalStatus,
  RoomType,
} from "@/lib/rooms/types";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: PillOption<RoomOperationalStatus>[] = [
  {
    value: "AVAILABLE",
    label: "Available",
    hint: "Ready for check-in",
    activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-sm",
  },
  {
    value: "OCCUPIED",
    label: "Occupied",
    hint: "Guest currently staying",
    activeClass: "bg-indigo-600 text-white border-indigo-600 shadow-sm",
  },
  {
    value: "DIRTY",
    label: "Needs Cleaning",
    hint: "Turnover pending",
    activeClass: "bg-amber-600 text-white border-amber-600 shadow-sm",
  },
  {
    value: "CLEANING",
    label: "Cleaning",
    hint: "Staff working inside",
    activeClass: "bg-sky-600 text-white border-sky-600 shadow-sm",
  },
  {
    value: "OUT_OF_ORDER",
    label: "Maintenance",
    hint: "Out of order",
    activeClass: "bg-rose-600 text-white border-rose-600 shadow-sm",
  },
];

const HK_OPTIONS: PillOption<RoomHousekeepingStatus>[] = [
  {
    value: "CLEAN",
    label: "Clean & Ready",
    activeClass: "bg-emerald-600 text-white border-emerald-600",
  },
  {
    value: "DIRTY",
    label: "Dirty",
    activeClass: "bg-amber-600 text-white border-amber-600",
  },
  {
    value: "CLEANING",
    label: "Cleaning",
    activeClass: "bg-sky-600 text-white border-sky-600",
  },
  {
    value: "INSPECTION_PENDING",
    label: "Needs Inspection",
    activeClass: "bg-violet-600 text-white border-violet-600",
  },
];

const QUICK_VIEWS = ["Garden View", "Temple View", "Pool View", "Balcony", "Courtyard"];

export interface RoomEditorFormValues {
  roomNumber: string;
  roomName: string;
  roomTypeId: string;
  floorId: string;
  status: RoomOperationalStatus;
  housekeepingStatus: RoomHousekeepingStatus;
  maxOccupancy: string;
  viewType: string;
  notes: string;
  isActive: boolean;
}

interface RoomEditorFormProps {
  mode: "create" | "edit";
  backHref: string;
  floors: Floor[];
  roomTypes: RoomType[];
  values: RoomEditorFormValues;
  onChange: (patch: Partial<RoomEditorFormValues>) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  error: string | null;
}

export function RoomEditorForm({
  mode,
  backHref,
  floors,
  roomTypes,
  values,
  onChange,
  onSubmit,
  isSubmitting,
  error,
}: RoomEditorFormProps) {
  const isEdit = mode === "edit";
  const selectedType = roomTypes.find((t) => t.id === values.roomTypeId);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <FormHeroBanner
        badgeText={isEdit ? "Edit Room Inventory" : "New Physical Room"}
        title={isEdit ? `Edit Room ${values.roomNumber}` : "Add New Hotel Room"}
        description={
          isEdit
            ? "Update room category, floor placement, cleaning state, or guest-facing view."
            : "Set up a physical room or cottage and pick its category, floor, and starting status."
        }
        icon={<BedDouble className="h-5.5 w-5.5" />}
        backHref={backHref}
        backLabel={isEdit ? "Back to Room" : "All Rooms"}
        rightSlot={
          selectedType && (
            <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-[#E6CA8B]/30 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#E6CA8B]">
                Selected Category Rate
              </p>
              <p className="text-base font-extrabold text-white mt-0.5">
                ₹{Number(selectedType.base_rate || 0).toLocaleString("en-IN")}{" "}
                <span className="text-xs font-normal text-white/70">/ night</span>
              </p>
            </div>
          )
        }
      />

      <FormErrorBanner message={error} />

      {!isEdit && roomTypes.length === 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-sm flex items-center justify-between gap-4">
          <div>
            <h4 className="font-bold">Create a Room Type First</h4>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              You need at least one category (such as Standard, Deluxe, or Cottage) before adding rooms.
            </p>
          </div>
          <Link href="/rooms/types" className="shrink-0">
            <Button size="sm" variant="primary">
              Configure Room Types
            </Button>
          </Link>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-5">
        {/* Step 1: Room Identity & Floor */}
        <FormSectionCard
          step={1}
          accent="garnet"
          icon={<BedDouble className="h-4.5 w-4.5" />}
          title="Room Number, Floor & Category"
          subtitle="Give the room a number guests & reception recognize, then tap its category."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label required>Room Number / Code</Label>
              <Input
                placeholder="e.g. 100, 101, 200"
                value={values.roomNumber}
                onChange={(e) => onChange({ roomNumber: e.target.value })}
                leftElement={<Tag className="h-4 w-4 text-[var(--primary)]" />}
                required
              />
              <p className="text-[11px] text-[var(--foreground-muted)] mt-1.5">
                Must be unique within this branch.
              </p>
            </div>

            <div>
              <Label>Custom Room Name (Optional)</Label>
              <Input
                placeholder="e.g. Royal Suite, Forest Cottage 1"
                value={values.roomName}
                onChange={(e) => onChange({ roomName: e.target.value })}
              />
            </div>
          </div>

          {/* Interactive Floor Pills */}
          {floors.length > 0 && (
            <div className="pt-1">
              <Label className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[var(--primary)]" />
                Floor / Wing
              </Label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ floorId: "" })}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                    values.floorId === ""
                      ? "bg-[#881326] text-white border-[#881326] shadow-xs"
                      : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
                  )}
                >
                  Ground / Unassigned
                </button>
                {floors.map((f) => {
                  const selected = values.floorId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onChange({ floorId: f.id })}
                      className={cn(
                        "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                        selected
                          ? "bg-[#881326] text-white border-[#881326] shadow-xs"
                          : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
                      )}
                    >
                      {f.floor_number !== null ? `${f.name} (Floor ${f.floor_number})` : f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Visual Room Type Category Cards */}
          {roomTypes.length > 0 && (
            <div className="pt-1">
              <Label required>Room Category / Tariff Plan</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {roomTypes.map((rt) => {
                  const selected = values.roomTypeId === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => onChange({ roomTypeId: rt.id })}
                      className={cn(
                        "p-3.5 rounded-xl border text-left transition-all cursor-pointer relative",
                        selected
                          ? "border-[#881326] bg-[#881326]/[0.06] dark:bg-[#881326]/20 ring-2 ring-[#881326]/25 shadow-sm"
                          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-extrabold text-[var(--foreground)] leading-snug">
                          {rt.name}
                        </span>
                        {selected && (
                          <CheckCircle2 className="h-4.5 w-4.5 text-[#881326] dark:text-[#E6CA8B] shrink-0" />
                        )}
                      </div>
                      <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-sm font-black text-[#881326] dark:text-[#E6CA8B]">
                          ₹{Number(rt.base_rate || 0).toLocaleString("en-IN")}
                          <span className="text-[10.5px] font-medium text-[var(--foreground-muted)]">
                            {" "}
                            / night
                          </span>
                        </span>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[var(--secondary)] text-[var(--foreground-muted)]">
                          Max {rt.max_occupancy} guests
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </FormSectionCard>

        {/* Step 2: Operational & Housekeeping Status */}
        <FormSectionCard
          step={2}
          accent="emerald"
          icon={<Sparkles className="h-4.5 w-4.5" />}
          title="Room Readiness & Housekeeping Status"
          subtitle="Tap the current condition so Front Desk and Housekeeping stay in sync."
        >
          <div>
            <Label>Operational Status</Label>
            <ChoicePillGroup
              options={STATUS_OPTIONS}
              value={values.status}
              onChange={(status) => onChange({ status })}
              columns={3}
            />
          </div>

          <div className="pt-1">
            <Label>Housekeeping Cleaning State</Label>
            <ChoicePillGroup
              options={HK_OPTIONS}
              value={values.housekeepingStatus}
              onChange={(housekeepingStatus) => onChange({ housekeepingStatus })}
              columns={4}
            />
          </div>
        </FormSectionCard>

        {/* Step 3: Features, Capacity & Notes */}
        <FormSectionCard
          step={3}
          accent="sky"
          icon={<Eye className="h-4.5 w-4.5" />}
          title="Capacity, View & Notes"
          subtitle="Optional view tags and special details for front desk staff."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Max Guests Allowed (Override)</Label>
              <Input
                type="number"
                min="1"
                max="20"
                placeholder="Leave empty to use category default"
                value={values.maxOccupancy}
                onChange={(e) => onChange({ maxOccupancy: e.target.value })}
              />
            </div>

            <div>
              <Label>Room View / Feature</Label>
              <Input
                placeholder="e.g. Garden View, Pool View, Balcony"
                value={values.viewType}
                onChange={(e) => onChange({ viewType: e.target.value })}
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_VIEWS.map((view) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => onChange({ viewType: view })}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer",
                      values.viewType === view
                        ? "bg-sky-600 text-white border-sky-600"
                        : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
                    )}
                  >
                    + {view}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Label>Internal Room Notes</Label>
            <Textarea
              placeholder="Connecting door, ground-floor wheelchair access, twin beds setup, etc."
              value={values.notes}
              onChange={(e) => onChange({ notes: e.target.value })}
              rows={3}
            />
          </div>

          {isEdit && (
            <label
              htmlFor="isActiveCheck"
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)] cursor-pointer hover:bg-[var(--secondary)] transition-colors"
            >
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--foreground)]">
                  Room Active in Sellable Inventory
                </p>
                <p className="text-[11px] text-[var(--foreground-muted)]">
                  Turn off if this room is permanently closed without deleting its history.
                </p>
              </div>
              <input
                type="checkbox"
                id="isActiveCheck"
                checked={values.isActive}
                onChange={(e) => onChange({ isActive: e.target.checked })}
                className="h-5 w-5 rounded text-[#881326] focus:ring-[#881326] cursor-pointer"
              />
            </label>
          )}
        </FormSectionCard>

        {/* Submit Footer */}
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm">
          <Link href={backHref}>
            <Button type="button" variant="outline" size="md" disabled={isSubmitting}>
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isSubmitting || (!isEdit && roomTypes.length === 0)}
            className="px-6 shadow-md"
          >
            <Save className="h-4 w-4 mr-2" />
            {isSubmitting
              ? isEdit
                ? "Saving Changes..."
                : "Creating Room..."
              : isEdit
              ? "Save Room Changes"
              : "Create & Add Room"}
          </Button>
        </div>
      </form>
    </div>
  );
}
