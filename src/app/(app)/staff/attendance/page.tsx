"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarCheck2, Users } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { PageHeader } from "@/components/shared/page-header";
import { StaffAttendanceWorkspace } from "@/components/staff/staff-attendance-workspace";
import { StaffAttendanceRecord, StaffDepartment, StaffMember } from "@/lib/staff/types";
import { getCachedData } from "@/lib/cache/pms-data-cache";
import { loadAttendanceSnapshot, type AttendanceSnapshot } from "@/lib/cache/route-loaders";

export default function StaffAttendancePage() {
  return (
    <RoutePermissionGuard permission="attendance.view" moduleName="Staff Attendance & Ledger">
      <StaffAttendanceContent />
    </RoutePermissionGuard>
  );
}

function StaffAttendanceContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;
  const propertyName = currentProperty?.property_name || "Rudrik Hotel PMS";

  const initialCache = activePropertyId
    ? getCachedData<AttendanceSnapshot>("attendance", activePropertyId, "default")
    : undefined;

  const [loading, setLoading] = React.useState(!initialCache);
  const [error, setError] = React.useState<string | null>(null);
  const [staff, setStaff] = React.useState<StaffMember[]>(() => initialCache?.staff ?? []);
  const [departments, setDepartments] = React.useState<StaffDepartment[]>(
    () => initialCache?.departments ?? []
  );
  const [records, setRecords] = React.useState<StaffAttendanceRecord[]>(
    () => initialCache?.records ?? []
  );

  const loadData = React.useCallback(
    async (force = false) => {
      if (!activePropertyId) {
        setLoading(false);
        return;
      }

      const cached = !force
        ? getCachedData<AttendanceSnapshot>("attendance", activePropertyId, "default")
        : undefined;

      if (cached) {
        setStaff(cached.staff);
        setDepartments(cached.departments);
        setRecords(cached.records);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const snap = await loadAttendanceSnapshot(activePropertyId, force || Boolean(cached));
        setStaff(snap.staff);
        setDepartments(snap.departments);
        setRecords(snap.records);
      } catch (err: unknown) {
        if (!cached) {
          setError(
            err instanceof Error ? err.message : "Failed to load staff attendance data."
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [activePropertyId]
  );

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      if (activePropertyId) {
        void Promise.resolve().then(() => {
          if (isMounted) void loadData();
        });
      } else {
        void Promise.resolve().then(() => {
          if (isMounted) setLoading(false);
        });
      }
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, loadData]);

  // Realtime sync on staff_attendance table
  React.useEffect(() => {
    if (!activePropertyId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`stayhub:staff-attendance:${activePropertyId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "staff_attendance",
          filter: `property_id=eq.${activePropertyId}`,
        },
        () => {
          void loadData(true);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activePropertyId, loadData]);

  if (authLoading || (loading && staff.length === 0)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Staff Attendance & Ledger"
          description="Daily calendar roll call, one-tap attendance marking, and per-employee attendance ledger."
          breadcrumbs={[
            { label: "Team", href: "/staff" },
            { label: "Attendance" },
          ]}
        />
        <LoadingState message="Loading attendance calendar & staff roster..." />
      </div>
    );
  }

  if (error && staff.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Staff Attendance & Ledger"
          description="Daily calendar roll call, one-tap attendance marking, and per-employee attendance ledger."
          breadcrumbs={[
            { label: "Team", href: "/staff" },
            { label: "Attendance" },
          ]}
        />
        <ErrorState
          title="Failed to Load Attendance"
          description={error}
          onRetry={() => void loadData(true)}
        />
      </div>
    );
  }

  const activeCount = staff.filter((s) => s.is_active).length;

  return (
    <div className="space-y-6 pb-12">
      {/* ── LUXURY ATTENDANCE HERO HEADER ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#18080C] via-[#34101A] to-[#4A1522] px-7 pt-7 pb-6 shadow-xl border border-[#E6CA8B]/20">
        <div className="absolute -top-12 -right-12 w-56 h-56 bg-[#881326]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-20 w-44 h-44 bg-[#C59B4E]/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E6CA8B] bg-amber-400/10 border border-[#E6CA8B]/30 px-2.5 py-1 rounded-full mb-3">
              <CalendarCheck2 className="h-3.5 w-3.5" />
              <span>Manager Roll Call &amp; Ledger</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-serif font-black text-white tracking-tight leading-tight">
              Staff Attendance
              <span className="block text-[#E6CA8B]/90 text-xl font-semibold mt-0.5">
                Daily Calendar &amp; Employee Muster Ledger
              </span>
            </h1>

            <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-white/75">
              <span>
                <strong className="text-white">{activeCount}</strong> active staff on roster
              </span>
              <span className="text-white/25">·</span>
              <span>
                <strong className="text-[#E6CA8B]">{departments.length}</strong> departments
              </span>
              <span className="text-white/25">·</span>
              <span>{propertyName}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link href="/staff">
              <button
                type="button"
                className="h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-bold text-white bg-white/12 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
              >
                <Users className="h-4 w-4 text-[#E6CA8B]" />
                <span>Staff Directory</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      <StaffAttendanceWorkspace
        propertyId={activePropertyId || ""}
        propertyName={propertyName}
        staff={staff}
        departments={departments}
        initialRecords={records}
      />
    </div>
  );
}
