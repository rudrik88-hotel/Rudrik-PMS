"use client";

import * as React from "react";
import {
  CalendarCheck2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
  Check,
  AlertCircle,
  Coffee,
  Briefcase,
  Sun,
  RotateCcw,
} from "lucide-react";
import {
  AttendanceStatus,
  StaffAttendanceRecord,
  StaffDepartment,
  StaffMember,
} from "@/lib/staff/types";
import { getMonthlyAttendanceRecords } from "@/lib/staff/queries";
import {
  bulkMarkAttendanceAction,
  clearStaffAttendanceAction,
  markStaffAttendanceAction,
} from "@/lib/staff/actions";
import { useAuth } from "@/lib/auth/context";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";

interface StaffAttendanceWorkspaceProps {
  propertyId: string;
  propertyName?: string;
  staff: StaffMember[];
  departments: StaffDepartment[];
  initialRecords?: StaffAttendanceRecord[];
  initialYear?: number;
  initialMonth?: number; // 0-indexed (0 = Jan)
}

interface AttendanceStatusMeta {
  value: AttendanceStatus;
  short: string;
  label: string;
  activeBtn: string;
  idleBtn: string;
  pillBadge: string;
  calendarCell: string;
  dotColor: string;
  weight: number; // Contribution toward attendance rate
}

const ATTENDANCE_STATUSES: AttendanceStatusMeta[] = [
  {
    value: "PRESENT",
    short: "P",
    label: "Present",
    activeBtn: "bg-emerald-600 text-white border-emerald-600 shadow-xs",
    idleBtn: "bg-[var(--card)] text-emerald-800 border-emerald-500/25 hover:bg-emerald-500/12",
    pillBadge: "bg-emerald-500/15 text-emerald-800 border-emerald-500/30",
    calendarCell: "bg-emerald-500/15 border-emerald-500/35 text-emerald-900",
    dotColor: "bg-emerald-500",
    weight: 1,
  },
  {
    value: "LATE",
    short: "L",
    label: "Late",
    activeBtn: "bg-amber-500 text-white border-amber-500 shadow-xs",
    idleBtn: "bg-[var(--card)] text-amber-800 border-amber-500/25 hover:bg-amber-500/12",
    pillBadge: "bg-amber-500/15 text-amber-800 border-amber-500/30",
    calendarCell: "bg-amber-500/15 border-amber-500/35 text-amber-900",
    dotColor: "bg-amber-500",
    weight: 1,
  },
  {
    value: "HALF_DAY",
    short: "HD",
    label: "Half Day",
    activeBtn: "bg-sky-600 text-white border-sky-600 shadow-xs",
    idleBtn: "bg-[var(--card)] text-sky-800 border-sky-500/25 hover:bg-sky-500/12",
    pillBadge: "bg-sky-500/15 text-sky-800 border-sky-500/30",
    calendarCell: "bg-sky-500/15 border-sky-500/35 text-sky-900",
    dotColor: "bg-sky-500",
    weight: 0.5,
  },
  {
    value: "ABSENT",
    short: "A",
    label: "Absent",
    activeBtn: "bg-rose-600 text-white border-rose-600 shadow-xs",
    idleBtn: "bg-[var(--card)] text-rose-800 border-rose-500/25 hover:bg-rose-500/12",
    pillBadge: "bg-rose-500/15 text-rose-800 border-rose-500/30",
    calendarCell: "bg-rose-500/15 border-rose-500/35 text-rose-900",
    dotColor: "bg-rose-500",
    weight: 0,
  },
  {
    value: "ON_LEAVE",
    short: "LV",
    label: "On Leave",
    activeBtn: "bg-violet-600 text-white border-violet-600 shadow-xs",
    idleBtn: "bg-[var(--card)] text-violet-800 border-violet-500/25 hover:bg-violet-500/12",
    pillBadge: "bg-violet-500/15 text-violet-800 border-violet-500/30",
    calendarCell: "bg-violet-500/15 border-violet-500/35 text-violet-900",
    dotColor: "bg-violet-500",
    weight: 0,
  },
  {
    value: "WEEK_OFF",
    short: "WO",
    label: "Week Off",
    activeBtn: "bg-teal-600 text-white border-teal-600 shadow-xs",
    idleBtn: "bg-[var(--card)] text-teal-800 border-teal-500/25 hover:bg-teal-500/12",
    pillBadge: "bg-teal-500/15 text-teal-800 border-teal-500/30",
    calendarCell: "bg-teal-500/15 border-teal-500/35 text-teal-900",
    dotColor: "bg-teal-500",
    weight: 1,
  },
  {
    value: "HOLIDAY",
    short: "H",
    label: "Holiday",
    activeBtn: "bg-indigo-600 text-white border-indigo-600 shadow-xs",
    idleBtn: "bg-[var(--card)] text-indigo-800 border-indigo-500/25 hover:bg-indigo-500/12",
    pillBadge: "bg-indigo-500/15 text-indigo-800 border-indigo-500/30",
    calendarCell: "bg-indigo-500/15 border-indigo-500/35 text-indigo-900",
    dotColor: "bg-indigo-500",
    weight: 1,
  },
];

const STATUS_META_MAP = new Map<AttendanceStatus, AttendanceStatusMeta>(
  ATTENDANCE_STATUSES.map((s) => [s.value, s])
);

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMonthDateBounds(year: number, monthIndex: number) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const mm = String(monthIndex + 1).padStart(2, "0");
  return {
    daysInMonth,
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${String(daysInMonth).padStart(2, "0")}`,
    monthLabel: new Date(year, monthIndex, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    }),
    firstWeekday: new Date(year, monthIndex, 1).getDay(),
  };
}

function formatTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
}

function formatTimeDisplay(iso?: string | null): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(checkIn?: string | null, checkOut?: string | null): string {
  if (!checkIn || !checkOut) return "—";
  const mins = Math.round(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 60_000
  );
  if (mins <= 0) return "—";
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export function StaffAttendanceWorkspace({
  propertyId,
  propertyName = "Rudrik Hotel",
  staff,
  departments,
  initialRecords,
  initialYear,
  initialMonth,
}: StaffAttendanceWorkspaceProps) {
  const { currentRole, hasPermission } = useAuth();
  const { success, error: toastError } = useToast();

  const todayDate = React.useMemo(() => new Date(), []);
  const todayIso = React.useMemo(() => toLocalIsoDate(todayDate), [todayDate]);

  const [viewYear, setViewYear] = React.useState(initialYear ?? todayDate.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(initialMonth ?? todayDate.getMonth());
  const [selectedDate, setSelectedDate] = React.useState(todayIso);

  const [modeTab, setModeTab] = React.useState<"rollcall" | "matrix" | "ledger">("rollcall");
  const [search, setSearch] = React.useState("");
  const [selectedDept, setSelectedDept] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState<AttendanceStatus | "ALL" | "UNMARKED">(
    "ALL"
  );
  const [selectedStaffId, setSelectedStaffId] = React.useState<string>(staff[0]?.id ?? "");

  const [records, setRecords] = React.useState<StaffAttendanceRecord[]>(
    () => initialRecords ?? []
  );
  const [loadingMonth, setLoadingMonth] = React.useState(!initialRecords);
  const [savingKeys, setSavingKeys] = React.useState<Set<string>>(() => new Set());
  const [bulkSaving, setBulkSaving] = React.useState(false);

  // Quick editor modal for check-in/out & remarks (accessible from Roll Call, Matrix, or Staff Ledger)
  const [editModalTarget, setEditModalTarget] = React.useState<{
    staff: StaffMember;
    date: string;
    record?: StaffAttendanceRecord;
  } | null>(null);
  const [modalStatus, setModalStatus] = React.useState<AttendanceStatus>("PRESENT");
  const [modalCheckIn, setModalCheckIn] = React.useState("");
  const [modalCheckOut, setModalCheckOut] = React.useState("");
  const [modalNotes, setModalNotes] = React.useState("");
  const [modalSaving, setModalSaving] = React.useState(false);

  const canManageAttendance = React.useMemo(() => {
    const role = (currentRole || "").toUpperCase();
    return (
      ["SUPER_ADMIN", "HOTEL_OWNER", "GENERAL_MANAGER", "MANAGER", "ADMIN"].includes(role) ||
      hasPermission("attendance.manage")
    );
  }, [currentRole, hasPermission]);

  const monthInfo = React.useMemo(
    () => getMonthDateBounds(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const loadMonthData = React.useCallback(async () => {
    if (!propertyId) return;
    setLoadingMonth(true);
    try {
      const data = await getMonthlyAttendanceRecords(
        propertyId,
        monthInfo.startDate,
        monthInfo.endDate
      );
      setRecords(data);
    } catch (err) {
      console.error("Failed loading attendance month:", err);
    } finally {
      setLoadingMonth(false);
    }
  }, [propertyId, monthInfo.startDate, monthInfo.endDate]);

  React.useEffect(() => {
    let isMounted = true;
    void Promise.resolve().then(() => {
      if (isMounted) void loadMonthData();
    });
    return () => {
      isMounted = false;
    };
  }, [loadMonthData]);

  const activeStaff = React.useMemo(
    () => staff.filter((s) => s.is_active),
    [staff]
  );

  // Fast O(1) lookup by `${staffId}_${date}`
  const recordByKey = React.useMemo(() => {
    const map = new Map<string, StaffAttendanceRecord>();
    for (const rec of records) {
      map.set(`${rec.staff_id}_${rec.attendance_date}`, rec);
    }
    return map;
  }, [records]);

  // Day-level breakdown across the whole month for the Calendar indicator dots
  const dailySummaryMap = React.useMemo(() => {
    const map = new Map<
      string,
      { totalMarked: number; presentLike: number; absent: number; leaveOrOff: number }
    >();
    for (const rec of records) {
      const curr = map.get(rec.attendance_date) || {
        totalMarked: 0,
        presentLike: 0,
        absent: 0,
        leaveOrOff: 0,
      };
      curr.totalMarked += 1;
      if (rec.status === "PRESENT" || rec.status === "LATE" || rec.status === "HALF_DAY") {
        curr.presentLike += 1;
      } else if (rec.status === "ABSENT") {
        curr.absent += 1;
      } else {
        curr.leaveOrOff += 1;
      }
      map.set(rec.attendance_date, curr);
    }
    return map;
  }, [records]);

  // Selected date counts
  const selectedDateStats = React.useMemo(() => {
    let present = 0;
    let late = 0;
    let halfDay = 0;
    let absent = 0;
    let onLeave = 0;
    let weekOffOrHoliday = 0;
    let marked = 0;

    for (const member of activeStaff) {
      const rec = recordByKey.get(`${member.id}_${selectedDate}`);
      if (!rec) continue;
      marked += 1;
      if (rec.status === "PRESENT") present += 1;
      else if (rec.status === "LATE") late += 1;
      else if (rec.status === "HALF_DAY") halfDay += 1;
      else if (rec.status === "ABSENT") absent += 1;
      else if (rec.status === "ON_LEAVE") onLeave += 1;
      else weekOffOrHoliday += 1;
    }

    const unmarked = Math.max(0, activeStaff.length - marked);
    const attendanceRate =
      marked > 0 ? Math.round(((present + late + halfDay * 0.5) / marked) * 100) : 0;

    return {
      total: activeStaff.length,
      marked,
      unmarked,
      present,
      late,
      halfDay,
      absent,
      onLeave,
      weekOffOrHoliday,
      attendanceRate,
    };
  }, [activeStaff, recordByKey, selectedDate]);

  // Filtered staff list for Roll Call & Monthly Matrix
  const filteredStaff = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStaff.filter((s) => {
      if (selectedDept !== "ALL" && s.department_id !== selectedDept) return false;

      if (modeTab === "rollcall" && statusFilter !== "ALL") {
        const rec = recordByKey.get(`${s.id}_${selectedDate}`);
        if (statusFilter === "UNMARKED") {
          if (rec) return false;
        } else if (rec?.status !== statusFilter) {
          return false;
        }
      }

      if (q) {
        const name = `${s.first_name} ${s.last_name}`.toLowerCase();
        const code = (s.employee_code || "").toLowerCase();
        const dept = (s.department?.name || "").toLowerCase();
        const desig = (s.designation || "").toLowerCase();
        if (!name.includes(q) && !code.includes(q) && !dept.includes(q) && !desig.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [activeStaff, selectedDept, modeTab, statusFilter, recordByKey, selectedDate, search]);

  const upsertLocalRecord = (nextRec: StaffAttendanceRecord) => {
    setRecords((prev) => {
      const idx = prev.findIndex(
        (r) =>
          r.staff_id === nextRec.staff_id && r.attendance_date === nextRec.attendance_date
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextRec;
        return copy;
      }
      return [...prev, nextRec];
    });
  };

  const removeLocalRecord = (staffId: string, date: string) => {
    setRecords((prev) =>
      prev.filter((r) => !(r.staff_id === staffId && r.attendance_date === date))
    );
  };

  const handleQuickMark = async (
    member: StaffMember,
    date: string,
    nextStatus: AttendanceStatus
  ) => {
    if (!canManageAttendance) return;

    const existing = recordByKey.get(`${member.id}_${date}`);
    const key = `${member.id}_${date}`;
    setSavingKeys((prev) => new Set(prev).add(key));

    // Optimistic update
    const optimistic: StaffAttendanceRecord = existing
      ? { ...existing, status: nextStatus, updated_at: new Date().toISOString() }
      : {
          id: `temp-${key}`,
          property_id: propertyId,
          staff_id: member.id,
          attendance_date: date,
          status: nextStatus,
          source: "MANAGER",
          check_in_at:
            date === todayIso && (nextStatus === "PRESENT" || nextStatus === "LATE")
              ? new Date().toISOString()
              : null,
        };
    upsertLocalRecord(optimistic);

    const res = await markStaffAttendanceAction(propertyId, {
      staffId: member.id,
      attendanceDate: date,
      status: nextStatus,
    });

    setSavingKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });

    if (!res.success || !res.data) {
      if (existing) upsertLocalRecord(existing);
      else removeLocalRecord(member.id, date);
      toastError("Failed to mark attendance", res.error || "Please try again.");
      return;
    }

    upsertLocalRecord(res.data);
  };

  const handleBulkMarkUnmarked = async (status: AttendanceStatus) => {
    if (!canManageAttendance) return;

    const targets = filteredStaff.filter(
      (member) => !recordByKey.get(`${member.id}_${selectedDate}`)
    );
    if (targets.length === 0) {
      success("Already Marked", "All visible staff already have attendance for this date.");
      return;
    }

    setBulkSaving(true);
    const res = await bulkMarkAttendanceAction(propertyId, {
      attendanceDate: selectedDate,
      entries: targets.map((s) => ({ staffId: s.id, status })),
    });
    setBulkSaving(false);

    if (!res.success || !res.data) {
      toastError("Batch Mark Failed", res.error || "Could not mark batch attendance.");
      return;
    }

    for (const rec of res.data) {
      upsertLocalRecord(rec);
    }

    const label = STATUS_META_MAP.get(status)?.label || status;
    success(
      "Attendance Updated",
      `Marked ${res.data.length} staff member${res.data.length === 1 ? "" : "s"} as ${label}.`
    );
  };

  const openEditModal = (member: StaffMember, date: string) => {
    const rec = recordByKey.get(`${member.id}_${date}`);
    setEditModalTarget({ staff: member, date, record: rec });
    setModalStatus(rec?.status || "PRESENT");
    setModalCheckIn(formatTimeInput(rec?.check_in_at));
    setModalCheckOut(formatTimeInput(rec?.check_out_at));
    setModalNotes(rec?.notes || "");
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalTarget || !canManageAttendance) return;

    setModalSaving(true);
    const res = await markStaffAttendanceAction(propertyId, {
      staffId: editModalTarget.staff.id,
      attendanceDate: editModalTarget.date,
      status: modalStatus,
      checkInTime: modalCheckIn.trim() ? modalCheckIn : null,
      checkOutTime: modalCheckOut.trim() ? modalCheckOut : null,
      notes: modalNotes.trim() ? modalNotes : null,
    });
    setModalSaving(false);

    if (!res.success || !res.data) {
      toastError("Save Failed", res.error || "Failed to update attendance record.");
      return;
    }

    upsertLocalRecord(res.data);
    setEditModalTarget(null);
    success(
      "Attendance Saved",
      `${editModalTarget.staff.first_name} ${editModalTarget.staff.last_name} updated for ${editModalTarget.date}.`
    );
  };

  const handleClearModalRecord = async () => {
    if (!editModalTarget || !canManageAttendance) return;
    setModalSaving(true);
    const res = await clearStaffAttendanceAction(
      propertyId,
      editModalTarget.staff.id,
      editModalTarget.date
    );
    setModalSaving(false);

    if (!res.success) {
      toastError("Clear Failed", res.error || "Could not clear attendance record.");
      return;
    }

    removeLocalRecord(editModalTarget.staff.id, editModalTarget.date);
    setEditModalTarget(null);
    success("Cleared", "Attendance entry reset to unmarked.");
  };

  const navigateMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    const clampedDay = Math.min(
      Number(selectedDate.split("-")[2] || 1),
      new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    );
    setSelectedDate(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(
        clampedDay
      ).padStart(2, "0")}`
    );
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(toLocalIsoDate(now));
  };

  const stepSelectedDay = (delta: number) => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const next = new Date(y, m - 1, d + delta);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDate(toLocalIsoDate(next));
  };

  const handleExportCsv = () => {
    const dayNumbers = Array.from({ length: monthInfo.daysInMonth }, (_, i) => i + 1);
    const headers = [
      "Employee Code",
      "Staff Name",
      "Department",
      "Designation",
      ...dayNumbers.map((d) => `${monthInfo.monthLabel.slice(0, 3)} ${d}`),
      "Present",
      "Late",
      "Half Day",
      "Absent",
      "Leave",
      "Week Off",
      "Holiday",
    ];

    const mm = String(viewMonth + 1).padStart(2, "0");
    const rows = filteredStaff.map((member) => {
      const counts: Record<AttendanceStatus, number> = {
        PRESENT: 0,
        LATE: 0,
        HALF_DAY: 0,
        ABSENT: 0,
        ON_LEAVE: 0,
        WEEK_OFF: 0,
        HOLIDAY: 0,
      };
      const dayCells = dayNumbers.map((day) => {
        const dateKey = `${viewYear}-${mm}-${String(day).padStart(2, "0")}`;
        const rec = recordByKey.get(`${member.id}_${dateKey}`);
        if (!rec) return "-";
        counts[rec.status] += 1;
        return STATUS_META_MAP.get(rec.status)?.short || rec.status;
      });
      return [
        member.employee_code || "",
        `${member.first_name} ${member.last_name}`.trim(),
        member.department?.name || "General",
        member.designation || "",
        ...dayCells,
        counts.PRESENT,
        counts.LATE,
        counts.HALF_DAY,
        counts.ABSENT,
        counts.ON_LEAVE,
        counts.WEEK_OFF,
        counts.HOLIDAY,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `${propertyName.toLowerCase().replace(/\s+/g, "-")}-attendance-${viewYear}-${mm}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Staff ledger details for Tab 3
  const selectedStaff = React.useMemo(
    () => staff.find((s) => s.id === selectedStaffId) ?? staff[0] ?? null,
    [staff, selectedStaffId]
  );

  const selectedStaffLedger = React.useMemo(() => {
    if (!selectedStaff) {
      return {
        entries: [] as StaffAttendanceRecord[],
        counts: { PRESENT: 0, LATE: 0, HALF_DAY: 0, ABSENT: 0, ON_LEAVE: 0, WEEK_OFF: 0, HOLIDAY: 0 },
        rate: 0,
      };
    }

    const entries = records
      .filter((r) => r.staff_id === selectedStaff.id)
      .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));

    const counts: Record<AttendanceStatus, number> = {
      PRESENT: 0,
      LATE: 0,
      HALF_DAY: 0,
      ABSENT: 0,
      ON_LEAVE: 0,
      WEEK_OFF: 0,
      HOLIDAY: 0,
    };

    let weighted = 0;
    for (const r of entries) {
      counts[r.status] = (counts[r.status] ?? 0) + 1;
      weighted += STATUS_META_MAP.get(r.status)?.weight ?? 0;
    }

    const workingMarked = entries.length - counts.WEEK_OFF - counts.HOLIDAY;
    const rate =
      workingMarked > 0
        ? Math.min(100, Math.round(((counts.PRESENT + counts.LATE + counts.HALF_DAY * 0.5) / workingMarked) * 100))
        : entries.length > 0
        ? Math.round((weighted / entries.length) * 100)
        : 0;

    return { entries, counts, rate };
  }, [selectedStaff, records]);

  const formattedSelectedDate = React.useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [selectedDate]);

  const calendarDays = React.useMemo(() => {
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < monthInfo.firstWeekday; i++) {
      cells.push({ day: null, iso: null });
    }
    const mm = String(viewMonth + 1).padStart(2, "0");
    for (let day = 1; day <= monthInfo.daysInMonth; day++) {
      cells.push({
        day,
        iso: `${viewYear}-${mm}-${String(day).padStart(2, "0")}`,
      });
    }
    return cells;
  }, [monthInfo.firstWeekday, monthInfo.daysInMonth, viewYear, viewMonth]);

  return (
    <div className="space-y-6">
      {/* ── 1. DAILY SUMMARY KPI CAPSULES ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          {
            id: "ALL" as const,
            label: "Active Team",
            value: selectedDateStats.total,
            sub: `${selectedDateStats.marked} marked`,
            icon: Users,
            ring: "border-[#881326]/40 bg-[#881326]/5",
            iconClass: "bg-[#881326]/12 text-[#881326]",
          },
          {
            id: "PRESENT" as const,
            label: "Present",
            value: selectedDateStats.present,
            sub: "On time",
            icon: UserCheck,
            ring: "border-emerald-500/45 bg-emerald-500/10",
            iconClass: "bg-emerald-500/18 text-emerald-700",
          },
          {
            id: "LATE" as const,
            label: "Late Arrival",
            value: selectedDateStats.late,
            sub: "Delayed check-in",
            icon: Clock,
            ring: "border-amber-500/45 bg-amber-500/10",
            iconClass: "bg-amber-500/18 text-amber-700",
          },
          {
            id: "HALF_DAY" as const,
            label: "Half Day",
            value: selectedDateStats.halfDay,
            sub: "Partial shift",
            icon: Sun,
            ring: "border-sky-500/45 bg-sky-500/10",
            iconClass: "bg-sky-500/18 text-sky-700",
          },
          {
            id: "ABSENT" as const,
            label: "Absent",
            value: selectedDateStats.absent,
            sub: `${selectedDateStats.onLeave} on leave`,
            icon: AlertCircle,
            ring: "border-rose-500/45 bg-rose-500/10",
            iconClass: "bg-rose-500/18 text-rose-700",
          },
          {
            id: "UNMARKED" as const,
            label: "Pending",
            value: selectedDateStats.unmarked,
            sub: selectedDateStats.unmarked === 0 ? "All marked" : "Needs marking",
            icon: Coffee,
            ring: "border-[#C59B4E]/50 bg-[#C59B4E]/12",
            iconClass: "bg-[#C59B4E]/20 text-[#8D6B26]",
          },
        ].map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setModeTab("rollcall");
                setStatusFilter(isSelected && card.id !== "ALL" ? "ALL" : card.id);
              }}
              className={cn(
                "flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer group",
                isSelected
                  ? cn(card.ring, "ring-2 ring-[#881326]/30 shadow-sm bg-[var(--card)]")
                  : "bg-[var(--card)] border-[var(--border)] hover:border-[#881326]/30 hover:shadow-xs"
              )}
            >
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] block">
                  {card.label}
                </span>
                <div className="text-2xl font-black text-[var(--foreground)] mt-0.5 tabular-nums">
                  {card.value}
                </div>
                <span className="text-[11px] font-medium text-[var(--foreground-muted)] block">
                  {card.sub}
                </span>
              </div>
              <div
                className={cn(
                  "h-9 w-9 rounded-xl flex items-center justify-center shrink-0 border border-current/15 transition-transform group-hover:scale-105",
                  card.iconClass
                )}
              >
                <Icon className="h-4.5 w-4.5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* ── 2. VIEW MODE SWITCHER & MONTH CONTROLS ── */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: "rollcall" as const,
              label: "Daily Roll Call",
              icon: CalendarCheck2,
              activeClass: "bg-[#881326] text-white shadow-sm",
            },
            {
              id: "matrix" as const,
              label: "Monthly Ledger Matrix",
              icon: FileSpreadsheet,
              activeClass: "bg-emerald-600 text-white shadow-sm",
            },
            {
              id: "ledger" as const,
              label: "Staff Ledger",
              icon: Briefcase,
              activeClass: "bg-sky-600 text-white shadow-sm",
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = modeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setModeTab(t.id)}
                className={cn(
                  "px-4 py-2 min-h-[40px] rounded-xl text-[13px] font-bold transition-all flex items-center gap-2 cursor-pointer",
                  active
                    ? t.activeClass
                    : "bg-[var(--secondary)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-1">
            <button
              type="button"
              onClick={() => navigateMonth(-1)}
              className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-[var(--card)] text-[var(--foreground)] cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-extrabold text-[var(--foreground)] min-w-[132px] text-center">
              {monthInfo.monthLabel}
            </span>
            <button
              type="button"
              onClick={() => navigateMonth(1)}
              className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-[var(--card)] text-[var(--foreground)] cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={jumpToToday}
            className="h-10 px-3.5 rounded-xl text-xs font-bold border-[var(--border)]"
          >
            Today
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-xl text-xs font-bold border-[var(--border)] gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[#881326]" />
            <span>Export CSV</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void loadMonthData()}
            title="Refresh Attendance Ledger"
            className="h-10 w-10 rounded-xl border-[var(--border)]"
          >
            <RotateCcw className={cn("h-4 w-4", loadingMonth && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* ── 3. TAB A: DAILY ROLL CALL (INTERACTIVE CALENDAR + ONE-TAP ROLL CALL) ── */}
      {modeTab === "rollcall" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT: Calendar Picker */}
          <div className="xl:col-span-4 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#881326]/12 text-[#881326] border border-[#881326]/20 flex items-center justify-center">
                  <CalendarDays className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[var(--foreground)]">
                    Attendance Calendar
                  </h3>
                  <p className="text-[11px] text-[var(--foreground-muted)]">
                    Select any date to mark or review staff
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--foreground-muted)] py-1"
                >
                  {day}
                </div>
              ))}

              {calendarDays.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="h-12" />;
                }
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;
                const summary = dailySummaryMap.get(cell.iso);
                const markedCount = summary?.totalMarked ?? 0;
                const allMarked = activeStaff.length > 0 && markedCount >= activeStaff.length;
                const isPartial = markedCount > 0 && markedCount < activeStaff.length;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={cn(
                      "h-12 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer relative",
                      isSelected
                        ? "bg-gradient-to-br from-[#881326] to-[#A4243B] text-white border-[#881326] shadow-md scale-[1.03]"
                        : isToday
                        ? "bg-[#E6CA8B]/20 border-[#C59B4E] text-[var(--foreground)] font-bold"
                        : allMarked
                        ? "bg-emerald-500/10 border-emerald-500/30 text-[var(--foreground)] hover:bg-emerald-500/15"
                        : isPartial
                        ? "bg-amber-500/10 border-amber-500/30 text-[var(--foreground)] hover:bg-amber-500/15"
                        : "bg-[var(--secondary)]/55 border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                    )}
                  >
                    <span className="text-xs font-extrabold leading-none">{cell.day}</span>
                    {markedCount > 0 ? (
                      <span
                        className={cn(
                          "text-[9px] font-mono font-bold px-1 rounded",
                          isSelected
                            ? "bg-white/20 text-white"
                            : allMarked
                            ? "text-emerald-800"
                            : "text-amber-800"
                        )}
                      >
                        {markedCount}/{activeStaff.length}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "h-1 w-1 rounded-full",
                          isSelected ? "bg-white/60" : "bg-[var(--border)]"
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Compact Legend */}
            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2 text-[11px] text-[var(--foreground-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Full Day Marked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Partial Marked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C59B4E]" />
                Today
              </span>
            </div>
          </div>

          {/* RIGHT: One-Tap Roll Call List */}
          <div className="xl:col-span-8 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs overflow-hidden">
            {/* Roll Call Header + Quick Day Switch + Batch Action */}
            <div className="p-5 border-b border-[var(--border)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1 bg-[var(--secondary)] border border-[var(--border)] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => stepSelectedDay(-1)}
                      className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[var(--card)] cursor-pointer"
                      title="Previous Day"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSelectedDay(1)}
                      className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[var(--card)] cursor-pointer"
                      title="Next Day"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-[var(--foreground)]">
                        {formattedSelectedDate}
                      </h3>
                      {selectedDate === todayIso && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-800 border border-emerald-500/30">
                          Today
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--foreground-muted)]">
                      {selectedDateStats.marked} of {selectedDateStats.total} staff marked •{" "}
                      {selectedDateStats.attendanceRate}% attendance
                    </p>
                  </div>
                </div>

                {canManageAttendance && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={bulkSaving || selectedDateStats.unmarked === 0}
                      onClick={() => void handleBulkMarkUnmarked("PRESENT")}
                      className="h-9 px-3.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {bulkSaving
                          ? "Marking..."
                          : `Mark Unmarked Present (${selectedDateStats.unmarked})`}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={bulkSaving || selectedDateStats.unmarked === 0}
                      onClick={() => void handleBulkMarkUnmarked("WEEK_OFF")}
                      className="h-9 px-3 rounded-xl text-xs font-bold border-[var(--border)]"
                    >
                      Rest Off
                    </Button>
                  </div>
                )}
              </div>

              {/* Search + Department Filters */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search staff by name, employee code, role..."
                    className="w-full h-9.5 pl-9 pr-8 text-xs bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--ring)] text-[var(--foreground)]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--foreground-muted)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="h-9.5 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs font-semibold text-[var(--foreground)] cursor-pointer"
                >
                  <option value="ALL">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Staff Roll Call Rows */}
            <div className="divide-y divide-[var(--border)]">
              {filteredStaff.length === 0 ? (
                <div className="p-10 text-center text-xs text-[var(--foreground-muted)]">
                  No matching staff members found.
                </div>
              ) : (
                filteredStaff.map((member) => {
                  const rec = recordByKey.get(`${member.id}_${selectedDate}`);
                  const currentStatus = rec?.status;
                  const isSaving = savingKeys.has(`${member.id}_${selectedDate}`);
                  const fullName = `${member.first_name} ${member.last_name}`.trim();

                  return (
                    <div
                      key={member.id}
                      className="p-4 hover:bg-[var(--surface-hover)]/45 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={fullName} size="md" className="shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-[var(--foreground)] truncate">
                              {fullName}
                            </span>
                            <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-md bg-[var(--secondary)] text-[var(--foreground-muted)] border border-[var(--border)]">
                              {member.employee_code}
                            </span>
                            {member.department?.name && (
                              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#881326]/8 text-[#881326] border border-[#881326]/20">
                                {member.department.name}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 text-[11.5px] text-[var(--foreground-muted)] mt-0.5 flex-wrap">
                            <span>{member.designation || "Hotel Staff"}</span>
                            {rec?.check_in_at && (
                              <span className="font-mono text-emerald-700 font-semibold">
                                In: {formatTimeDisplay(rec.check_in_at)}
                              </span>
                            )}
                            {rec?.check_out_at && (
                              <span className="font-mono text-sky-700 font-semibold">
                                Out: {formatTimeDisplay(rec.check_out_at)}
                              </span>
                            )}
                            {rec?.notes && (
                              <span className="italic truncate max-w-[180px]">
                                &ldquo;{rec.notes}&rdquo;
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* One-Tap Status Buttons + Time/Note + Ledger */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ATTENDANCE_STATUSES.map((st) => {
                          const isCurrent = currentStatus === st.value;
                          return (
                            <button
                              key={st.value}
                              type="button"
                              disabled={!canManageAttendance || isSaving}
                              onClick={() => void handleQuickMark(member, selectedDate, st.value)}
                              title={st.label}
                              className={cn(
                                "h-8 px-2.5 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer flex items-center gap-1",
                                isCurrent ? st.activeBtn : st.idleBtn,
                                !canManageAttendance && "opacity-60 cursor-not-allowed"
                              )}
                            >
                              <span>{st.short}</span>
                              <span className="hidden xl:inline font-semibold">
                                {st.value === "PRESENT" || st.value === "ABSENT" || st.value === "LATE"
                                  ? st.label
                                  : ""}
                              </span>
                            </button>
                          );
                        })}

                        {canManageAttendance && (
                          <button
                            type="button"
                            onClick={() => openEditModal(member, selectedDate)}
                            className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--secondary)] hover:bg-[var(--surface-hover)] text-[11px] font-bold text-[var(--foreground)] flex items-center gap-1 cursor-pointer"
                            title="Edit check-in/out time & remarks"
                          >
                            <Clock className="h-3.5 w-3.5 text-[#881326]" />
                            <span className="hidden sm:inline">Details</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStaffId(member.id);
                            setModeTab("ledger");
                          }}
                          className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] text-[11px] font-bold text-[#881326] cursor-pointer"
                          title="Open Staff Attendance Ledger"
                        >
                          Ledger
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── 4. TAB B: MONTHLY LEDGER MATRIX (MUSTER ROLL) ── */}
      {modeTab === "matrix" && (
        <div className="space-y-4">
          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter staff in ledger..."
                  className="w-full h-9 pl-9 pr-3 text-xs bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl focus:outline-none text-[var(--foreground)]"
                />
              </div>

              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="h-9 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs font-semibold text-[var(--foreground)]"
              >
                <option value="ALL">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {ATTENDANCE_STATUSES.map((st) => (
                <span
                  key={st.value}
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold border",
                    st.pillBadge
                  )}
                >
                  {st.short}: {st.label}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-[#6E0F1E] via-[#881326] to-[#A4243B] border-b-2 border-[#C59B4E] text-[#FFFBF4] text-[10.5px] font-bold uppercase tracking-wider">
                    <th className="py-3 px-3.5 sticky left-0 z-20 bg-[#6E0F1E] min-w-[200px]">
                      Staff Member
                    </th>
                    {Array.from({ length: monthInfo.daysInMonth }, (_, i) => i + 1).map((day) => {
                      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                        day
                      ).padStart(2, "0")}`;
                      const isToday = iso === todayIso;
                      return (
                        <th
                          key={day}
                          className={cn(
                            "py-3 px-1.5 text-center min-w-[34px] font-mono",
                            isToday && "bg-[#C59B4E]/35 text-[#FFFBF4]"
                          )}
                        >
                          {day}
                        </th>
                      );
                    })}
                    <th className="py-3 px-2.5 text-center bg-[#881326]">P</th>
                    <th className="py-3 px-2.5 text-center bg-[#881326]">A</th>
                    <th className="py-3 px-3 text-right bg-[#881326]">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredStaff.map((member) => {
                    const mm = String(viewMonth + 1).padStart(2, "0");
                    let presentCount = 0;
                    let lateCount = 0;
                    let halfCount = 0;
                    let absentCount = 0;
                    let totalWorkingMarked = 0;

                    for (let d = 1; d <= monthInfo.daysInMonth; d++) {
                      const iso = `${viewYear}-${mm}-${String(d).padStart(2, "0")}`;
                      const rec = recordByKey.get(`${member.id}_${iso}`);
                      if (!rec) continue;
                      if (rec.status === "PRESENT") {
                        presentCount += 1;
                        totalWorkingMarked += 1;
                      } else if (rec.status === "LATE") {
                        lateCount += 1;
                        totalWorkingMarked += 1;
                      } else if (rec.status === "HALF_DAY") {
                        halfCount += 1;
                        totalWorkingMarked += 1;
                      } else if (rec.status === "ABSENT") {
                        absentCount += 1;
                        totalWorkingMarked += 1;
                      } else if (rec.status === "ON_LEAVE") {
                        totalWorkingMarked += 1;
                      }
                    }

                    const rate =
                      totalWorkingMarked > 0
                        ? Math.round(
                            ((presentCount + lateCount + halfCount * 0.5) / totalWorkingMarked) * 100
                          )
                        : 0;

                    return (
                      <tr key={member.id} className="hover:bg-[var(--surface-hover)]/45">
                        <td className="py-2.5 px-3.5 sticky left-0 z-10 bg-[var(--card)] border-r border-[var(--border)]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStaffId(member.id);
                              setModeTab("ledger");
                            }}
                            className="text-left group cursor-pointer"
                          >
                            <div className="font-bold text-[var(--foreground)] group-hover:text-[#881326] truncate max-w-[175px]">
                              {member.first_name} {member.last_name}
                            </div>
                            <div className="text-[10px] text-[var(--foreground-muted)] font-mono">
                              {member.employee_code} · {member.department?.name || "General"}
                            </div>
                          </button>
                        </td>

                        {Array.from({ length: monthInfo.daysInMonth }, (_, i) => i + 1).map(
                          (day) => {
                            const iso = `${viewYear}-${mm}-${String(day).padStart(2, "0")}`;
                            const rec = recordByKey.get(`${member.id}_${iso}`);
                            const meta = rec ? STATUS_META_MAP.get(rec.status) : undefined;
                            const isToday = iso === todayIso;

                            return (
                              <td
                                key={day}
                                className={cn(
                                  "p-1 text-center",
                                  isToday && "bg-[#E6CA8B]/12"
                                )}
                              >
                                <button
                                  type="button"
                                  disabled={!canManageAttendance}
                                  onClick={() => openEditModal(member, iso)}
                                  title={`${member.first_name} • ${iso}: ${meta?.label || "Unmarked"}`}
                                  className={cn(
                                    "w-7 h-7 rounded-lg text-[10px] font-extrabold border flex items-center justify-center mx-auto transition-transform hover:scale-105 cursor-pointer",
                                    meta
                                      ? meta.pillBadge
                                      : "bg-[var(--secondary)]/60 border-[var(--border)] text-[var(--foreground-subtle)]",
                                    !canManageAttendance && "cursor-default"
                                  )}
                                >
                                  {meta ? meta.short : "—"}
                                </button>
                              </td>
                            );
                          }
                        )}

                        <td className="py-2.5 px-2.5 text-center font-mono font-bold text-emerald-700">
                          {presentCount + lateCount}
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-mono font-bold text-rose-700">
                          {absentCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-extrabold text-[var(--foreground)]">
                          {rate}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── 5. TAB C: INDIVIDUAL STAFF ATTENDANCE LEDGER & CALENDAR ── */}
      {modeTab === "ledger" && (
        <div className="space-y-5">
          {/* Staff Picker Bar */}
          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--foreground-muted)]">
                Select Staff Member:
              </span>
              <select
                value={selectedStaff?.id || ""}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="h-10 px-3.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-sm font-bold text-[var(--foreground)] min-w-[240px] cursor-pointer"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.first_name} {s.last_name} ({s.employee_code}) —{" "}
                    {s.department?.name || "General"}
                  </option>
                ))}
              </select>
            </div>

            {selectedStaff && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-3 py-1 rounded-full font-bold bg-emerald-500/12 text-emerald-800 border border-emerald-500/25">
                  Present: {selectedStaffLedger.counts.PRESENT}
                </span>
                <span className="px-3 py-1 rounded-full font-bold bg-amber-500/12 text-amber-800 border border-amber-500/25">
                  Late: {selectedStaffLedger.counts.LATE}
                </span>
                <span className="px-3 py-1 rounded-full font-bold bg-sky-500/12 text-sky-800 border border-sky-500/25">
                  Half Day: {selectedStaffLedger.counts.HALF_DAY}
                </span>
                <span className="px-3 py-1 rounded-full font-bold bg-rose-500/12 text-rose-800 border border-rose-500/25">
                  Absent: {selectedStaffLedger.counts.ABSENT}
                </span>
                <span className="px-3 py-1 rounded-full font-bold bg-[#881326] text-white">
                  Rate: {selectedStaffLedger.rate}%
                </span>
              </div>
            )}
          </div>

          {selectedStaff && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Employee Month Calendar View */}
              <div className="xl:col-span-6 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={`${selectedStaff.first_name} ${selectedStaff.last_name}`}
                      size="md"
                    />
                    <div>
                      <h3 className="font-extrabold text-sm text-[var(--foreground)]">
                        {selectedStaff.first_name} {selectedStaff.last_name} — {monthInfo.monthLabel}
                      </h3>
                      <p className="text-[11px] text-[var(--foreground-muted)]">
                        {selectedStaff.designation || "Hotel Staff"} • Click any calendar date to mark or edit
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {WEEKDAYS.map((day) => (
                    <div
                      key={day}
                      className="text-center text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--foreground-muted)] py-1"
                    >
                      {day}
                    </div>
                  ))}

                  {calendarDays.map((cell, idx) => {
                    if (!cell.day || !cell.iso) {
                      return <div key={`emp-empty-${idx}`} className="h-16" />;
                    }
                    const rec = recordByKey.get(`${selectedStaff.id}_${cell.iso}`);
                    const meta = rec ? STATUS_META_MAP.get(rec.status) : undefined;
                    const isToday = cell.iso === todayIso;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={!canManageAttendance}
                        onClick={() => openEditModal(selectedStaff, cell.iso!)}
                        className={cn(
                          "h-16 rounded-xl border p-1.5 flex flex-col justify-between text-left transition-all hover:shadow-sm cursor-pointer",
                          meta
                            ? meta.calendarCell
                            : "bg-[var(--secondary)]/50 border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-hover)]",
                          isToday && "ring-2 ring-[#C59B4E]"
                        )}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-[11px] font-extrabold">{cell.day}</span>
                          {meta && (
                            <span className="text-[9.5px] font-black uppercase">
                              {meta.short}
                            </span>
                          )}
                        </div>
                        <span className="text-[9.5px] font-semibold truncate w-full opacity-85">
                          {meta ? meta.label : "Unmarked"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chronological Attendance Ledger Table */}
              <div className="xl:col-span-6 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs overflow-hidden">
                <div className="p-4 border-b border-[var(--border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#881326]" />
                    <h3 className="font-bold text-sm text-[var(--foreground)]">
                      Detailed Attendance Ledger
                    </h3>
                  </div>
                  <span className="text-xs font-mono font-bold text-[var(--foreground-muted)]">
                    {selectedStaffLedger.entries.length} entries in {monthInfo.monthLabel}
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--secondary)] border-b border-[var(--border)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">In / Out</th>
                        <th className="py-3 px-4">Remarks</th>
                        {canManageAttendance && <th className="py-3 px-4 text-right">Edit</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {selectedStaffLedger.entries.length === 0 ? (
                        <tr>
                          <td
                            colSpan={canManageAttendance ? 5 : 4}
                            className="py-12 text-center text-[var(--foreground-muted)]"
                          >
                            No attendance records logged for {selectedStaff.first_name} in{" "}
                            {monthInfo.monthLabel}.
                          </td>
                        </tr>
                      ) : (
                        selectedStaffLedger.entries.map((entry) => {
                          const meta = STATUS_META_MAP.get(entry.status);
                          return (
                            <tr key={entry.id} className="hover:bg-[var(--surface-hover)]/45">
                              <td className="py-3 px-4 whitespace-nowrap font-bold font-mono text-[var(--foreground)]">
                                {entry.attendance_date}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border",
                                    meta?.pillBadge || "bg-[var(--secondary)] text-[var(--foreground)]"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "h-1.5 w-1.5 rounded-full",
                                      meta?.dotColor || "bg-slate-400"
                                    )}
                                  />
                                  {meta?.label || entry.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-[var(--foreground-muted)]">
                                <div>
                                  {formatTimeDisplay(entry.check_in_at)} →{" "}
                                  {formatTimeDisplay(entry.check_out_at)}
                                </div>
                                {entry.check_in_at && entry.check_out_at && (
                                  <div className="text-[10px] font-bold text-[#881326]">
                                    {formatDuration(entry.check_in_at, entry.check_out_at)}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-[var(--foreground-muted)] max-w-[180px] truncate">
                                {entry.notes || "—"}
                              </td>
                              {canManageAttendance && (
                                <td className="py-3 px-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEditModal(selectedStaff, entry.attendance_date)
                                    }
                                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] hover:bg-[var(--surface-hover)] text-[11px] font-bold text-[var(--foreground)] cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 6. QUICK EDIT / TIME & NOTE MODAL ── */}
      <Modal
        open={Boolean(editModalTarget)}
        onClose={() => setEditModalTarget(null)}
        title={
          editModalTarget
            ? `${editModalTarget.staff.first_name} ${editModalTarget.staff.last_name}`
            : "Mark Attendance"
        }
        description={
          editModalTarget
            ? `Attendance Entry for ${editModalTarget.date}`
            : undefined
        }
      >
        {editModalTarget && (
          <form onSubmit={handleSaveModal} className="space-y-4 pt-2">
            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--foreground)] block">
                Attendance Status
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ATTENDANCE_STATUSES.map((st) => {
                  const active = modalStatus === st.value;
                  return (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => setModalStatus(st.value)}
                      className={cn(
                        "px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                        active ? st.activeBtn : st.idleBtn
                      )}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--foreground)] block">
                  Check-In Time (Optional)
                </label>
                <input
                  type="time"
                  value={modalCheckIn}
                  onChange={(e) => setModalCheckIn(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--foreground)] block">
                  Check-Out Time (Optional)
                </label>
                <input
                  type="time"
                  value={modalCheckOut}
                  onChange={(e) => setModalCheckOut(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--foreground)] block">
                Manager Remarks / Shift Note
              </label>
              <textarea
                rows={2}
                value={modalNotes}
                onChange={(e) => setModalNotes(e.target.value)}
                placeholder="e.g. Morning shift covered, approved half-day leave..."
                className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)]"
              />
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
              {editModalTarget.record ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={modalSaving}
                  onClick={() => void handleClearModalRecord()}
                  className="text-xs font-bold text-rose-600 hover:bg-rose-500/10 rounded-xl"
                >
                  Clear Entry
                </Button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditModalTarget(null)}
                  className="text-xs rounded-xl h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={modalSaving}
                  className="text-xs bg-gradient-to-r from-[#881326] to-[#A4243B] text-white font-bold rounded-xl h-9 px-4"
                >
                  {modalSaving ? "Saving..." : "Save Attendance"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
