"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { getRoomTypeAvailability } from "@/lib/bookings/queries";
import { createBookingAction } from "@/lib/bookings/actions";
import { BookingSource, RoomTypeAvailability } from "@/lib/bookings/types";
import { GuestLookup } from "@/components/guests/guest-lookup";
import { GuestCRM } from "@/lib/guests/types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatCurrency } from "@/lib/dashboard/formatters";
import {
  ChoicePillGroup,
  FormErrorBanner,
  FormHeroBanner,
  FormSectionCard,
  QuantityStepper,
  type PillOption,
} from "@/components/ui/form-shell";
import {
  Calendar,
  BedDouble,
  User,
  FileText,
  CheckCircle2,
  Phone,
  Mail,
  Globe,
  IndianRupee,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { invalidateCache } from "@/lib/cache/pms-data-cache";
import { addDaysIST } from "@/lib/utils/ist-date";

const BOOKING_SOURCE_OPTIONS: PillOption<BookingSource>[] = [
  { value: "DIRECT", label: "Direct Front Desk", hint: "Reception booking" },
  { value: "WALK_IN", label: "Walk-In", hint: "Guest at counter" },
  { value: "PHONE", label: "Phone Call", hint: "Reserved by phone" },
  { value: "WEBSITE", label: "Website", hint: "Direct web booking" },
  { value: "OTA", label: "OTA / Portal", hint: "MakeMyTrip, Booking, Goibibo" },
  { value: "CORPORATE", label: "Corporate", hint: "Company stay" },
  { value: "TRAVEL_AGENT", label: "Travel Agent", hint: "Agency referral" },
];

function addDaysIso(baseDaysOffset: number): string {
  return addDaysIST(baseDaysOffset);
}

export default function NewBookingPage() {
  const router = useRouter();
  const { currentProperty, loading: authLoading } = useAuth();
  const supabase = React.useMemo(() => createClient(), []);
  const activePropertyId = currentProperty?.property_id;

  // Step 1: Dates & Occupants
  const [checkInDate, setCheckInDate] = React.useState(() => addDaysIso(0));
  const [checkOutDate, setCheckOutDate] = React.useState(() => addDaysIso(1));
  const [adults, setAdults] = React.useState(2);
  const [children, setChildren] = React.useState(0);

  // Step 2: Room selection
  const [roomTypes, setRoomTypes] = React.useState<RoomTypeAvailability[]>([]);
  const [loadingAvailability, setLoadingAvailability] = React.useState(false);
  const [selectedRoomTypeId, setSelectedRoomTypeId] = React.useState<string>("");
  const [selectedPhysicalRoomId, setSelectedPhysicalRoomId] = React.useState<string>("");
  const [customRate, setCustomRate] = React.useState<number | "">("");

  // Step 3: Guest information
  const [selectedGuest, setSelectedGuest] = React.useState<GuestCRM | null>(null);
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [nationality, setNationality] = React.useState("Indian");

  const handleSelectGuest = (guest: GuestCRM | null) => {
    setSelectedGuest(guest);
    if (guest) {
      setFirstName(guest.first_name || "");
      setLastName(guest.last_name || "");
      setEmail(guest.email || "");
      setPhone(guest.phone || "");
      setNationality(guest.nationality || "Indian");
    }
  };

  // Step 4: Booking Details & Optional Advance Payment
  const [bookingSource, setBookingSource] = React.useState<BookingSource>("DIRECT");
  const [specialRequests, setSpecialRequests] = React.useState("");
  const [internalNotes, setInternalNotes] = React.useState("");
  const [advanceAmount, setAdvanceAmount] = React.useState<number | "">("");
  const [advanceMethod, setAdvanceMethod] = React.useState<string>("UPI");
  const [advanceReference, setAdvanceReference] = React.useState("");
  const [advanceNotes, setAdvanceNotes] = React.useState("");

  // Status & submission
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const nights = React.useMemo(() => {
    const d1 = new Date(checkInDate);
    const d2 = new Date(checkOutDate);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 1;
    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  }, [checkInDate, checkOutDate]);

  const applyQuickStay = (startOffsetDays: number, stayNights: number) => {
    setCheckInDate(addDaysIso(startOffsetDays));
    setCheckOutDate(addDaysIso(startOffsetDays + stayNights));
  };

  const selectedRoomTypeIdRef = React.useRef(selectedRoomTypeId);
  React.useEffect(() => {
    selectedRoomTypeIdRef.current = selectedRoomTypeId;
  }, [selectedRoomTypeId]);

  const loadAvailability = React.useCallback(async () => {
    if (!activePropertyId || !checkInDate || !checkOutDate) return;
    setLoadingAvailability(true);
    try {
      const types = await getRoomTypeAvailability(
        supabase,
        activePropertyId,
        checkInDate,
        checkOutDate
      );
      setRoomTypes(types);

      const currentTypeId = selectedRoomTypeIdRef.current;
      if (!currentTypeId && types.length > 0) {
        const firstAvailable = types.find((t) => t.availableRooms > 0) || types[0];
        setSelectedRoomTypeId(firstAvailable.roomTypeId);
        setCustomRate(firstAvailable.effectiveRate);
      } else {
        const found = types.find((t) => t.roomTypeId === currentTypeId);
        if (found) {
          setCustomRate(found.effectiveRate);
        }
      }
    } catch (err: unknown) {
      console.error("Failed to load availability:", err);
    } finally {
      setLoadingAvailability(false);
    }
  }, [activePropertyId, checkInDate, checkOutDate, supabase]);

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading && activePropertyId) {
      void Promise.resolve().then(() => {
        if (!isMounted) return;
        void loadAvailability();
      });
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, loadAvailability]);

  const handleRoomTypeChange = (typeId: string) => {
    setSelectedRoomTypeId(typeId);
    setSelectedPhysicalRoomId("");
    const found = roomTypes.find((t) => t.roomTypeId === typeId);
    if (found) {
      setCustomRate(found.effectiveRate);
    }
  };

  const selectedType = roomTypes.find((t) => t.roomTypeId === selectedRoomTypeId);
  const currency = currentProperty?.currency || "INR";
  const effectiveRate = Number(customRate) || (selectedType?.effectiveRate || selectedType?.baseRate || 0);
  const totalAmount = effectiveRate * nights;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropertyId) return;

    if (!selectedRoomTypeId) {
      setError("Please select a room category.");
      return;
    }

    if (!firstName.trim() || !lastName.trim()) {
      setError("Guest first name and last name are required.");
      return;
    }

    const numericAdvance = Number(advanceAmount || 0);
    if (numericAdvance < 0 || !Number.isFinite(numericAdvance)) {
      setError("Advance payment amount cannot be negative.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const res = await createBookingAction({
      propertyId: activePropertyId,
      guestId: selectedGuest?.id,
      checkInDate,
      checkOutDate,
      adults: Number(adults) || 1,
      children: Number(children) || 0,
      bookingSource,
      specialRequests: specialRequests.trim() || undefined,
      internalNotes: internalNotes.trim() || undefined,
      guest: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        nationality: nationality.trim() || undefined,
      },
      rooms: [
        {
          roomTypeId: selectedRoomTypeId,
          roomId: selectedPhysicalRoomId ? selectedPhysicalRoomId : null,
          adults: Number(adults) || 1,
          children: Number(children) || 0,
          nightlyRate: effectiveRate,
        },
      ],
      advancePayment:
        numericAdvance > 0
          ? {
              amount: numericAdvance,
              paymentMethod: advanceMethod,
              paymentReference: advanceReference.trim() || undefined,
              notes: advanceNotes.trim() || undefined,
            }
          : undefined,
    });

    setSubmitting(false);

    if (res.success && res.data) {
      invalidateCache(activePropertyId, "bookings-list");
      invalidateCache(activePropertyId, "bookings-month");
      invalidateCache(activePropertyId, "front-desk");
      invalidateCache(activePropertyId, "dashboard");
      router.push(`/bookings/${res.data.bookingId}`);
    } else {
      setError(res.error || "Failed to create reservation.");
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <FormHeroBanner
        badgeText="New Guest Reservation"
        title="Book a Room"
        description="Pick stay dates, tap an available room category, fill in guest details, and confirm."
        icon={<Calendar className="h-5.5 w-5.5" />}
        backHref="/bookings"
        backLabel="All Bookings"
        rightSlot={
          <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-[#E6CA8B]/30 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#E6CA8B]">
              Estimated Total ({nights} {nights === 1 ? "Night" : "Nights"})
            </p>
            <p className="text-xl font-black text-white mt-0.5 tabular-nums">
              {formatCurrency(totalAmount, currency)}
            </p>
          </div>
        }
      />

      <FormErrorBanner message={error} />

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Step 1: Stay Dates & Occupants */}
        <FormSectionCard
          step={1}
          accent="sky"
          icon={<Calendar className="h-4.5 w-4.5" />}
          title="Stay Dates & Number of Guests"
          subtitle="Choose check-in and check-out dates, or tap a quick shortcut below."
          headerRight={
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              {nights} Night{nights > 1 ? "s" : ""} Stay
            </span>
          }
        >
          {/* Quick Date Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] mr-1">
              Quick Dates:
            </span>
            {[
              { label: "Check-In Today (1 Night)", offset: 0, nights: 1 },
              { label: "Check-In Today (2 Nights)", offset: 0, nights: 2 },
              { label: "Tomorrow (1 Night)", offset: 1, nights: 1 },
              { label: "3 Nights Package", offset: 1, nights: 3 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyQuickStay(preset.offset, preset.nights)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--secondary)] hover:bg-sky-500/15 hover:text-sky-700 dark:hover:text-sky-300 border border-[var(--border)] transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label required>Check-In Date</Label>
              <Input
                type="date"
                value={checkInDate}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckInDate(nextIn);
                  if (checkOutDate <= nextIn) {
                    setCheckOutDate(addDaysIST(1, nextIn));
                  }
                }}
                required
              />
            </div>

            <div>
              <Label required>Check-Out Date</Label>
              <Input
                type="date"
                value={checkOutDate}
                min={checkInDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                required
              />
            </div>

            <div>
              <Label required>Adults (Age 12+)</Label>
              <QuantityStepper
                value={adults}
                min={1}
                max={10}
                onChange={setAdults}
                unitLabel={adults === 1 ? "adult" : "adults"}
              />
            </div>

            <div>
              <Label>Children</Label>
              <QuantityStepper
                value={children}
                min={0}
                max={6}
                onChange={setChildren}
                unitLabel={children === 1 ? "child" : "children"}
              />
            </div>
          </div>
        </FormSectionCard>

        {/* Step 2: Room Category & Assignment */}
        <FormSectionCard
          step={2}
          accent="garnet"
          icon={<BedDouble className="h-4.5 w-4.5" />}
          title="Choose Room Category & Room Number"
          subtitle="Tap an available room category card to check rates and pick an optional room number."
          headerRight={
            loadingAvailability && (
              <span className="text-xs font-bold text-[#881326] dark:text-[#E6CA8B] animate-pulse">
                Checking live rooms...
              </span>
            )
          }
        >
          {roomTypes.length === 0 ? (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-200">
              No room categories configured yet. Configure categories in{" "}
              <Link href="/rooms/types" className="text-[#881326] dark:text-[#E6CA8B] underline font-bold">
                Room Types
              </Link>{" "}
              first.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {roomTypes.map((t) => {
                const isSelected = selectedRoomTypeId === t.roomTypeId;
                const isSoldOut = t.availableRooms === 0;

                return (
                  <button
                    key={t.roomTypeId}
                    type="button"
                    disabled={isSoldOut}
                    onClick={() => handleRoomTypeChange(t.roomTypeId)}
                    className={cn(
                      "p-4 rounded-xl border text-left transition-all cursor-pointer relative",
                      isSelected
                        ? "border-[#881326] bg-[#881326]/[0.06] dark:bg-[#881326]/20 ring-2 ring-[#881326]/25 shadow-sm"
                        : isSoldOut
                        ? "border-[var(--border)] bg-[var(--secondary)]/50 opacity-55 cursor-not-allowed"
                        : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-sm font-extrabold text-[var(--foreground)] block">
                          {t.roomTypeName}
                        </span>
                        <span className="text-[10.5px] font-mono text-[var(--foreground-muted)]">
                          {t.roomTypeCode}
                        </span>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="h-5 w-5 text-[#881326] dark:text-[#E6CA8B] shrink-0" />
                      )}
                    </div>

                    <div className="text-base font-black text-[#881326] dark:text-[#E6CA8B] mt-3 tabular-nums flex items-center gap-1.5 flex-wrap">
                      <span>{formatCurrency(t.effectiveRate, currency)}</span>
                      <span className="text-[11px] font-medium text-[var(--foreground-muted)]">
                        / night
                      </span>
                      {t.hasDynamicPricing && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          Date Pricing
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[var(--border)] text-[11.5px]">
                      <span className="text-[var(--foreground-muted)] font-medium">
                        Max {t.maxOccupancy} Guests
                      </span>
                      <span
                        className={cn(
                          "font-bold px-2 py-0.5 rounded-full text-[10.5px]",
                          t.availableRooms > 0
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
                        )}
                      >
                        {t.availableRooms > 0 ? `${t.availableRooms} Free` : "Sold Out"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedType && (
            <div className="space-y-4 pt-3 border-t border-[var(--border)]">
              <div>
                <Label>Pick Room Number Now (Optional)</Label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPhysicalRoomId("");
                      setCustomRate(selectedType.effectiveRate);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                      selectedPhysicalRoomId === ""
                        ? "bg-[#881326] text-white border-[#881326] shadow-xs"
                        : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
                    )}
                  >
                    Assign Later at Check-In
                  </button>
                  {selectedType.physicalRooms.map((rm) => {
                    const selected = selectedPhysicalRoomId === rm.id;
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => {
                          setSelectedPhysicalRoomId(rm.id);
                          setCustomRate(rm.effectiveRate);
                        }}
                        className={cn(
                          "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                          selected
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                            : "bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)] hover:border-emerald-500/50"
                        )}
                      >
                        Room {rm.room_number}
                        {rm.room_name ? ` · ${rm.room_name}` : ""}
                        {rm.hasDynamicPricing ? ` (${formatCurrency(rm.effectiveRate, currency)})` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-w-sm">
                <Label>Nightly Tariff Override ({currency})</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  leftElement={<IndianRupee className="h-4 w-4 text-[var(--primary)]" />}
                  value={customRate}
                  onChange={(e) =>
                    setCustomRate(e.target.value === "" ? "" : parseFloat(e.target.value))
                  }
                />
                <p className="text-[11px] text-[var(--foreground-muted)] mt-1.5">
                  Standard category rate is {formatCurrency(selectedType.baseRate, currency)}.{" "}
                  {selectedType.hasDynamicPricing
                    ? `Date-wise pricing averages ${formatCurrency(selectedType.effectiveRate, currency)}/night across these dates.`
                    : "Adjust only for custom negotiated deals."}
                </p>
                {selectedType.hasDynamicPricing && selectedType.nightlyBreakdown.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {selectedType.nightlyBreakdown.slice(0, 10).map((night) => (
                      <span
                        key={night.date}
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10.5px] font-semibold border tabular-nums",
                          night.isOverride
                            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30"
                            : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)]"
                        )}
                      >
                        {night.date.slice(5)}: {formatCurrency(night.rate, currency)}
                        {night.label ? ` (${night.label})` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </FormSectionCard>

        {/* Step 3: Primary Guest Details */}
        <FormSectionCard
          step={3}
          accent="emerald"
          icon={<User className="h-4.5 w-4.5" />}
          title="Guest Contact Information"
          subtitle="Search a returning guest by phone/name, or type details for a new guest."
          headerRight={
            selectedGuest && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                <Sparkles className="h-3.5 w-3.5" />
                Returning Guest Linked
              </span>
            )
          }
        >
          <div>
            <Label>Search Existing Guest (Optional)</Label>
            <GuestLookup
              propertyId={activePropertyId || ""}
              selectedGuest={selectedGuest}
              onSelectGuest={handleSelectGuest}
              placeholder="Search returning guest by name, phone number, or email..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border)]">
            <div>
              <Label required>First Name</Label>
              <Input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                leftElement={<User className="h-4 w-4" />}
                placeholder="e.g. Anirban"
                required
              />
            </div>

            <div>
              <Label required>Last Name</Label>
              <Input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                leftElement={<User className="h-4 w-4" />}
                placeholder="e.g. Chatterjee"
                required
              />
            </div>

            <div>
              <Label>Phone Number</Label>
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftElement={<Phone className="h-4 w-4" />}
                placeholder="e.g. +91 98765 43210"
              />
            </div>

            <div>
              <Label>Email Address</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftElement={<Mail className="h-4 w-4" />}
                placeholder="e.g. guest@example.com"
              />
            </div>

            <div className="sm:col-span-2">
              <Label>Nationality</Label>
              <Input
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                leftElement={<Globe className="h-4 w-4" />}
                placeholder="e.g. Indian"
              />
            </div>
          </div>
        </FormSectionCard>

        {/* Step 4: Booking Source & Notes */}
        <FormSectionCard
          step={4}
          accent="amber"
          icon={<FileText className="h-4.5 w-4.5" />}
          title="Booking Source & Notes"
          subtitle="Tap how this reservation came in and add any special guest requests."
        >
          <div>
            <Label>Where Did This Booking Come From?</Label>
            <ChoicePillGroup
              options={BOOKING_SOURCE_OPTIONS}
              value={bookingSource}
              onChange={setBookingSource}
              columns={3}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <Label>Guest Special Requests</Label>
              <Textarea
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Early check-in, ground floor room, extra pillow, temple pickup..."
                rows={3}
              />
            </div>

            <div>
              <Label>Private Staff Notes</Label>
              <Textarea
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Internal reception remarks (hidden from guest)..."
                rows={3}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[var(--foreground)]">
                  Advance Payment Received (Optional)
                </p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  Leave empty or ₹0 for Pay-at-Hotel bookings. Enter an amount if the guest paid a phone or counter deposit.
                </p>
              </div>
              {Number(advanceAmount || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAdvanceAmount("");
                    setAdvanceReference("");
                    setAdvanceNotes("");
                  }}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                >
                  Clear Advance (Pay at Hotel)
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <Label>Advance Amount ({currency})</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  leftElement={<IndianRupee className="h-4 w-4 text-emerald-600" />}
                  placeholder="0.00"
                  value={advanceAmount}
                  onChange={(e) =>
                    setAdvanceAmount(e.target.value === "" ? "" : parseFloat(e.target.value))
                  }
                />
              </div>

              <div>
                <Label>Payment Method</Label>
                <Select
                  value={advanceMethod}
                  onChange={(e) => setAdvanceMethod(e.target.value)}
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="ONLINE">Online Gateway</option>
                  <option value="WALLET">Wallet</option>
                </Select>
              </div>

              <div>
                <Label>Transaction Ref / UTR</Label>
                <Input
                  value={advanceReference}
                  onChange={(e) => setAdvanceReference(e.target.value)}
                  placeholder="Optional UTR / receipt #"
                />
              </div>

              <div>
                <Label>Deposit Note</Label>
                <Input
                  value={advanceNotes}
                  onChange={(e) => setAdvanceNotes(e.target.value)}
                  placeholder="e.g. Phone booking advance"
                />
              </div>
            </div>
          </div>
        </FormSectionCard>

        {/* Step 5: Summary & Confirm */}
        <div
          className="rounded-2xl p-5 sm:p-6 border border-[#E6CA8B]/30 shadow-xl text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            background: "linear-gradient(135deg, #18080C 0%, #280D14 55%, #421420 100%)",
          }}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#E6CA8B]">
              Reservation Summary · {nights} Night{nights > 1 ? "s" : ""} × {formatCurrency(effectiveRate, currency)}
            </p>
            <div className="flex flex-wrap items-baseline gap-3 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                {formatCurrency(totalAmount, currency)}
              </span>
              <span className="text-xs text-[#F3E7CC]/75">
                {selectedType?.roomTypeName || "Select a room category"}
              </span>
              {Number(advanceAmount || 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 tabular-nums">
                  Advance: {formatCurrency(Number(advanceAmount || 0), currency)} · Due on Arrival:{" "}
                  {formatCurrency(Math.max(0, totalAmount - Number(advanceAmount || 0)), currency)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link href="/bookings">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={submitting}
                className="border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                Cancel
              </Button>
            </Link>
            <Button
              type="submit"
              size="md"
              disabled={submitting || !selectedRoomTypeId || roomTypes.length === 0}
              className="gap-2 font-extrabold bg-gradient-to-r from-[#D4AF37] via-[#E6CA8B] to-[#F3E7CC] text-[#18080C] hover:brightness-105 shadow-lg px-6"
            >
              <CheckCircle2 className="h-4.5 w-4.5" />
              {submitting ? "Creating Booking..." : "Confirm & Create Booking"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
