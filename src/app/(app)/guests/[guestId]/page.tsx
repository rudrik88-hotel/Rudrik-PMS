"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { GuestCRM } from "@/lib/guests/types";
import { fetchGuestById } from "@/lib/guests/queries";
import { deactivateGuestAction } from "@/lib/guests/actions";
import {
  GuestStatusBadge,
  GuestPreferencesCard,
  GuestNotesCard,
} from "@/components/guests";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/states";
import {
  ArrowLeft,
  Edit2,
  Calendar,
  BedDouble,
  User,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Building,
  Sparkles,
  FileText,
  ExternalLink,
  Ban,
  PlusCircle,
  Eye,
  Globe,
  Moon,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type GuestTabId = "overview" | "reservations" | "stays" | "preferences" | "notes";

function getReservationStatusClass(status: string): string {
  switch (status?.toUpperCase()) {
    case "CONFIRMED":
    case "CHECKED_IN":
      return "bg-emerald-500/15 text-emerald-800 border-emerald-500/30";
    case "PENDING":
    case "TENTATIVE":
      return "bg-amber-500/15 text-amber-800 border-amber-500/30";
    case "CANCELLED":
    case "NO_SHOW":
      return "bg-rose-500/15 text-rose-800 border-rose-500/30";
    default:
      return "bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)]";
  }
}

export default function GuestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const guestId = params?.guestId as string;

  const { currentProperty, loading: authLoading } = useAuth();
  const supabase = React.useMemo(() => createClient(), []);
  const activePropertyId = currentProperty?.property_id;

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [guest, setGuest] = React.useState<GuestCRM | null>(null);
  const [activeTab, setActiveTab] = React.useState<GuestTabId>("overview");
  const [deactivating, setDeactivating] = React.useState(false);

  const loadGuest = React.useCallback(async () => {
    if (!activePropertyId || !guestId) return;

    setLoading(true);
    setError(null);
    try {
      const data = await fetchGuestById(supabase, activePropertyId, guestId);
      if (!data) {
        setError("Guest profile not found or does not belong to the active property.");
        return;
      }
      setGuest(data);
    } catch (err: unknown) {
      console.error("fetchGuestById error:", err);
      setError(err instanceof Error ? err.message : "Failed to load guest profile.");
    } finally {
      setLoading(false);
    }
  }, [activePropertyId, guestId, supabase]);

  React.useEffect(() => {
    let isMounted = true;
    void Promise.resolve().then(() => {
      if (isMounted) loadGuest();
    });
    return () => {
      isMounted = false;
    };
  }, [loadGuest]);

  const handleDeactivate = async () => {
    if (!activePropertyId || !guest) return;
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${guest.first_name} ${guest.last_name}? Guest history will remain intact.`
    );
    if (!confirmed) return;

    setDeactivating(true);
    try {
      const res = await deactivateGuestAction(activePropertyId, guest.id);
      if (res.success) {
        await loadGuest();
      } else {
        alert(res.error || "Failed to deactivate guest.");
      }
    } catch (err) {
      console.error("Deactivate error:", err);
    } finally {
      setDeactivating(false);
    }
  };

  if (authLoading || (loading && !guest)) {
    return <LoadingState message="Loading guest profile & history..." />;
  }

  if (error || !guest) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/guests")}
          className="gap-1.5 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Guests</span>
        </Button>
        <ErrorState
          title="Guest Profile Not Found"
          description={error || "The requested guest does not exist or has been removed."}
          onRetry={loadGuest}
        />
      </div>
    );
  }

  const fullName = `${guest.title ? `${guest.title} ` : ""}${guest.first_name} ${
    guest.middle_name ? `${guest.middle_name} ` : ""
  }${guest.last_name}`;

  const tabs: {
    id: GuestTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    activeClass: string;
    idleIconClass: string;
  }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: User,
      activeClass: "bg-[#881326] text-white shadow-sm",
      idleIconClass: "text-[#881326]",
    },
    {
      id: "reservations",
      label: "Reservations",
      icon: Calendar,
      badge: guest.reservations?.length,
      activeClass: "bg-sky-600 text-white shadow-sm",
      idleIconClass: "text-sky-600",
    },
    {
      id: "stays",
      label: "Stay History",
      icon: BedDouble,
      badge: guest.stays?.length,
      activeClass: "bg-emerald-600 text-white shadow-sm",
      idleIconClass: "text-emerald-600",
    },
    {
      id: "preferences",
      label: "Preferences",
      icon: Sparkles,
      badge: guest.preferences?.length,
      activeClass: "bg-amber-600 text-white shadow-sm",
      idleIconClass: "text-amber-600",
    },
    {
      id: "notes",
      label: "Staff Notes",
      icon: FileText,
      badge: guest.guest_notes?.length,
      activeClass: "bg-violet-600 text-white shadow-sm",
      idleIconClass: "text-violet-600",
    },
  ];

  const hasAddress = Boolean(
    guest.address_line_1 || guest.city || guest.state || guest.postal_code || guest.country
  );

  return (
    <div className="space-y-6">
      {/* ── LUXURY GUEST PROFILE HERO HEADER ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#18080C] via-[#34101A] to-[#4A1522] px-6 sm:px-8 pt-6 pb-6 shadow-xl border border-[#E6CA8B]/20">
        <div className="absolute -top-12 -right-12 w-60 h-60 bg-[#881326]/35 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-24 w-44 h-44 bg-[#C59B4E]/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          {/* Top Breadcrumb + Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/guests"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white/90 transition-all"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#E6CA8B]" />
                <span>All Guests</span>
              </Link>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/10 border border-[#E6CA8B]/30 text-[#E6CA8B] text-[10px] font-bold uppercase tracking-widest">
                Ref ID: {guest.id.slice(0, 8)}
              </span>

              <GuestStatusBadge status={guest.status} isReturning={guest.stats?.isReturning} />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link href={`/guests/${guest.id}/edit`}>
                <button
                  type="button"
                  className="h-9.5 px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold text-white bg-white/12 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
                >
                  <Edit2 className="h-3.5 w-3.5 text-[#E6CA8B]" />
                  <span>Edit Profile</span>
                </button>
              </Link>

              <Link href="/bookings/new">
                <button
                  type="button"
                  className="h-9.5 px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold text-[#18080C] bg-gradient-to-r from-[#E6CA8B] to-[#F3E7CC] hover:from-[#D4AF37] hover:to-[#E6CA8B] shadow-md transition-all cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>New Booking</span>
                </button>
              </Link>

              {guest.status !== "INACTIVE" && (
                <button
                  type="button"
                  onClick={handleDeactivate}
                  disabled={deactivating}
                  className="h-9.5 px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>{deactivating ? "Updating..." : "Deactivate"}</span>
                </button>
              )}
            </div>
          </div>

          {/* Identity + KPI Strip */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pt-2 border-t border-white/10">
            <div className="flex items-start sm:items-center gap-4">
              <Avatar
                name={`${guest.first_name} ${guest.last_name}`}
                size="lg"
                className="h-16 w-16 text-xl ring-2 ring-[#E6CA8B]/50 ring-offset-2 ring-offset-[#280D14] shadow-lg shrink-0"
              />

              <div className="space-y-2 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-serif font-black text-white tracking-tight leading-tight">
                  {fullName}
                </h1>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {guest.email && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/12 text-white/90">
                      <Mail className="h-3.5 w-3.5 text-[#E6CA8B]" />
                      <span>{guest.email}</span>
                    </span>
                  )}
                  {guest.phone && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/12 text-white/90 font-mono">
                      <Phone className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{guest.phone}</span>
                    </span>
                  )}
                  {guest.nationality && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/12 text-white/85">
                      <Globe className="h-3.5 w-3.5 text-sky-300" />
                      <span>{guest.nationality}</span>
                    </span>
                  )}
                  {guest.company_name && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/12 text-white/85">
                      <Building className="h-3.5 w-3.5 text-amber-300" />
                      <span>
                        {guest.company_name}
                        {guest.job_title ? ` (${guest.job_title})` : ""}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Summary Metrics Capsules */}
            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs text-center min-w-[92px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/65 flex items-center justify-center gap-1">
                  <BedDouble className="h-3 w-3 text-[#E6CA8B]" />
                  <span>Stays</span>
                </div>
                <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                  {guest.stats?.totalStays || 0}
                </div>
              </div>

              <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs text-center min-w-[92px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/65 flex items-center justify-center gap-1">
                  <Moon className="h-3 w-3 text-sky-300" />
                  <span>Nights</span>
                </div>
                <div className="text-xl font-black text-[#E6CA8B] mt-0.5 tabular-nums">
                  {guest.stats?.totalNights || 0}N
                </div>
              </div>

              <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs text-center min-w-[92px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/65 flex items-center justify-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  <span>Completed</span>
                </div>
                <div className="text-xl font-black text-emerald-400 mt-0.5 tabular-nums">
                  {guest.stats?.completedStays || 0}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── OPERATIONAL STATUS BANNERS ── */}
      {(guest.current_stay || guest.upcoming_reservation) && (
        <div className="space-y-3">
          {guest.current_stay && (
            <div className="p-4 bg-[var(--card)] rounded-2xl border border-emerald-500/35 border-l-4 border-l-emerald-600 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-700 border border-emerald-500/25 flex items-center justify-center shrink-0">
                  <BedDouble className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-bold text-[var(--foreground)] text-sm flex items-center gap-2 flex-wrap">
                    <span>Currently In-House: Room {guest.current_stay.room_number}</span>
                    <span className="text-[10px] uppercase font-extrabold text-emerald-800 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      Checked In
                    </span>
                  </div>
                  <div className="text-xs text-[var(--foreground-muted)] mt-0.5">
                    Checked in{" "}
                    {new Date(guest.current_stay.actual_check_in_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    • Expected Departure: {guest.current_stay.expected_check_out_date}
                  </div>
                </div>
              </div>

              <Link href={`/front-desk/stays/${guest.current_stay.id}`}>
                <Button
                  size="sm"
                  className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-9 px-4 font-bold shrink-0"
                >
                  <span>View Stay Console</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          )}

          {guest.upcoming_reservation && (
            <div className="p-4 bg-[var(--card)] rounded-2xl border border-[#881326]/30 border-l-4 border-l-[#881326] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-[#881326]/12 text-[#881326] border border-[#881326]/25 flex items-center justify-center shrink-0">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-bold text-[var(--foreground)] text-sm flex items-center gap-2 flex-wrap">
                    <span>
                      Upcoming Reservation: {guest.upcoming_reservation.confirmation_number}
                    </span>
                    <span className="text-[10px] uppercase font-extrabold text-[#881326] bg-[#881326]/10 border border-[#881326]/25 px-2 py-0.5 rounded-full">
                      Confirmed
                    </span>
                  </div>
                  <div className="text-xs text-[var(--foreground-muted)] mt-0.5">
                    Arrival: <strong className="text-[var(--foreground)]">{guest.upcoming_reservation.check_in_date}</strong>{" "}
                    → Departure: <strong className="text-[var(--foreground)]">{guest.upcoming_reservation.check_out_date}</strong>
                    {guest.upcoming_reservation.room_type_name
                      ? ` • ${guest.upcoming_reservation.room_type_name}`
                      : ""}
                  </div>
                </div>
              </div>

              <Link href={`/bookings/${guest.upcoming_reservation.id}`}>
                <Button
                  size="sm"
                  className="gap-1.5 text-xs bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white rounded-xl h-9 px-4 font-bold shrink-0 shadow-xs"
                >
                  <span>View Reservation</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* ── COLORFUL PILL SECTION TABS ── */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-2.5 flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-[13px] font-bold transition-all duration-150 whitespace-nowrap cursor-pointer",
                isActive
                  ? tab.activeClass
                  : "bg-[var(--secondary)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
              )}
            >
              <Icon className={cn("h-4 w-4", isActive ? "text-white" : tab.idleIconClass)} />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={cn(
                    "text-[11px] px-1.5 py-0.5 rounded-md font-mono font-bold",
                    isActive
                      ? "bg-white/25 text-white"
                      : "bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)]"
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── TAB PANELS ── */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal & Identity Card */}
          <div className="p-6 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3.5 border-b border-[var(--border)]">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#881326]/12 text-[#881326] border border-[#881326]/20 flex items-center justify-center">
                  <User className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[var(--foreground)]">
                    Personal &amp; Identity Details
                  </h3>
                  <p className="text-[11px] text-[var(--foreground-muted)]">
                    Profile information &amp; KYC verification
                  </p>
                </div>
              </div>
              <Link
                href={`/guests/${guest.id}/edit`}
                className="text-xs font-bold text-[#881326] hover:underline"
              >
                Edit
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Full Name
                </span>
                <span className="font-bold text-[var(--foreground)] text-sm">{fullName}</span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Preferred Name
                </span>
                <span className="font-semibold text-[var(--foreground)]">
                  {guest.preferred_name || "—"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Date of Birth
                </span>
                <span className="font-semibold text-[var(--foreground)]">
                  {guest.date_of_birth
                    ? new Date(guest.date_of_birth).toLocaleDateString()
                    : "Not provided"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Gender
                </span>
                <span className="font-semibold text-[var(--foreground)]">
                  {guest.gender || "Not specified"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Nationality
                </span>
                <span className="font-semibold text-[var(--foreground)]">
                  {guest.nationality || "Not specified"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Preferred Language
                </span>
                <span className="font-bold text-[var(--foreground)] uppercase">
                  {guest.preferred_language || "EN"}
                </span>
              </div>
            </div>

            {/* Official Identity Document */}
            <div className="pt-3 border-t border-[var(--border)]">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)] mb-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Identity Documentation</span>
              </div>
              {guest.id_document_type ? (
                <div className="p-3.5 bg-emerald-500/8 rounded-xl border border-emerald-500/25 text-xs grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block">
                      Document Type
                    </span>
                    <span className="font-bold text-[var(--foreground)] mt-0.5 block">
                      {guest.id_document_type}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block">
                      Document No.
                    </span>
                    <span className="font-bold font-mono text-[var(--foreground)] mt-0.5 block">
                      {guest.id_document_number || "Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block">
                      Issuing Country
                    </span>
                    <span className="font-semibold text-[var(--foreground)] mt-0.5 block">
                      {guest.id_document_country || "—"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[var(--secondary)]/50 border border-dashed border-[var(--border)] text-xs text-[var(--foreground-muted)]">
                  No identity document recorded.
                </div>
              )}
            </div>
          </div>

          {/* Contact & Address Card */}
          <div className="p-6 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3.5 border-b border-[var(--border)]">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-sky-500/12 text-sky-700 border border-sky-500/20 flex items-center justify-center">
                  <MapPin className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[var(--foreground)]">
                    Contact &amp; Address
                  </h3>
                  <p className="text-[11px] text-[var(--foreground-muted)]">
                    Communication channels &amp; billing address
                  </p>
                </div>
              </div>
              <Link
                href={`/guests/${guest.id}/edit`}
                className="text-xs font-bold text-[#881326] hover:underline"
              >
                Update
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Primary Email
                </span>
                <span className="font-semibold text-[var(--foreground)] break-all">
                  {guest.email || "None"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Phone Number
                </span>
                <span className="font-bold font-mono text-[var(--foreground)]">
                  {guest.phone || "None"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Alternate Phone
                </span>
                <span className="font-semibold font-mono text-[var(--foreground)]">
                  {guest.alternate_phone || "None"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block mb-1">
                  Marketing Consent
                </span>
                <span
                  className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold",
                    guest.marketing_consent
                      ? "bg-emerald-500/15 text-emerald-800 border border-emerald-500/25"
                      : "bg-[var(--card)] text-[var(--foreground-muted)] border border-[var(--border)]"
                  )}
                >
                  {guest.marketing_consent ? "Subscribed (Opted-in)" : "Not Subscribed"}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border)] text-xs space-y-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block">
                Residential / Billing Address
              </span>
              <div className="p-3.5 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)]/80 text-[var(--foreground)] font-medium leading-relaxed">
                {hasAddress ? (
                  <>
                    {guest.address_line_1 && <div>{guest.address_line_1}</div>}
                    {guest.address_line_2 && <div>{guest.address_line_2}</div>}
                    <div>
                      {[guest.city, guest.state, guest.postal_code].filter(Boolean).join(", ")}
                      {guest.country ? `, ${guest.country}` : ""}
                    </div>
                  </>
                ) : (
                  <span className="text-[var(--foreground-muted)] font-normal">
                    No address recorded for this guest.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reservations Tab */}
      {activeTab === "reservations" && (
        <div className="overflow-hidden border border-[var(--border)] rounded-2xl bg-[var(--card)] shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[var(--foreground)] border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#6E0F1E] via-[#881326] to-[#A4243B] border-b-2 border-[#C59B4E] text-[#FFFBF4] uppercase tracking-wider text-[11px] font-bold">
                  <th className="py-3.5 px-4">Confirmation</th>
                  <th className="py-3.5 px-4">Stay Dates</th>
                  <th className="py-3.5 px-4">Room Category</th>
                  <th className="py-3.5 px-4">Channel</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {(guest.reservations || []).length > 0 ? (
                  (guest.reservations || []).map((res) => (
                    <tr
                      key={res.id}
                      className="hover:bg-[var(--surface-hover)]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-[var(--foreground)] font-mono">
                        {res.confirmation_number}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[var(--foreground)]">
                        {res.check_in_date} → {res.check_out_date}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[var(--foreground)]">
                        {res.reservation_rooms?.[0]?.room_type?.name || "Standard"}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-[var(--secondary)] text-[var(--foreground)] font-semibold border border-[var(--border)]">
                          {res.booking_source}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={cn(
                            "text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border",
                            getReservationStatusClass(res.status)
                          )}
                        >
                          {res.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link href={`/bookings/${res.id}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs gap-1.5 rounded-xl border-[var(--border)] font-semibold"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#881326]" />
                            <span>Details</span>
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[var(--foreground-muted)]">
                      No reservations recorded for this guest.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stays Tab */}
      {activeTab === "stays" && (
        <div className="overflow-hidden border border-[var(--border)] rounded-2xl bg-[var(--card)] shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[var(--foreground)] border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#6E0F1E] via-[#881326] to-[#A4243B] border-b-2 border-[#C59B4E] text-[#FFFBF4] uppercase tracking-wider text-[11px] font-bold">
                  <th className="py-3.5 px-4">Room</th>
                  <th className="py-3.5 px-4">Actual Check-in</th>
                  <th className="py-3.5 px-4">Actual Check-out</th>
                  <th className="py-3.5 px-4">Expected Departure</th>
                  <th className="py-3.5 px-4">Stay Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {(guest.stays || []).length > 0 ? (
                  (guest.stays || []).map((st) => (
                    <tr
                      key={st.id}
                      className="hover:bg-[var(--surface-hover)]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-[var(--foreground)]">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#280D14] text-[#F3E7CC] text-xs font-extrabold">
                          Room {st.room?.room_number || "—"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[var(--foreground)]">
                        {st.actual_check_in_at
                          ? new Date(st.actual_check_in_at).toLocaleString()
                          : "Not checked in"}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[var(--foreground)]">
                        {st.actual_check_out_at
                          ? new Date(st.actual_check_out_at).toLocaleString()
                          : "In-House"}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[var(--foreground)]">
                        {st.expected_check_out_date}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={cn(
                            "text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border",
                            st.status === "CHECKED_IN"
                              ? "bg-emerald-500/15 text-emerald-800 border-emerald-500/30"
                              : "bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)]"
                          )}
                        >
                          {st.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link href={`/front-desk/stays/${st.id}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs gap-1.5 rounded-xl border-[var(--border)] font-semibold"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#881326]" />
                            <span>Stay Console</span>
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[var(--foreground-muted)]">
                      No physical stay history recorded for this guest.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Preferences Tab */}
      {activeTab === "preferences" && (
        <GuestPreferencesCard
          propertyId={activePropertyId || ""}
          guestId={guest.id}
          preferences={guest.preferences || []}
          onPreferenceChanged={loadGuest}
        />
      )}

      {/* Notes Tab */}
      {activeTab === "notes" && (
        <GuestNotesCard
          propertyId={activePropertyId || ""}
          guestId={guest.id}
          notes={guest.guest_notes || []}
          onNotesChanged={loadGuest}
        />
      )}
    </div>
  );
}
