"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ArrivalItem, DepartureItem } from "@/lib/dashboard/types";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/badge";
import { CalendarCheck, CalendarX, ArrowUpRight, Clock, BedDouble, UserCheck, LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TodayArrivalsDeparturesProps {
  arrivals: ArrivalItem[];
  departures: DepartureItem[];
  loading?: boolean;
}

export function TodayArrivalsDepartures({
  arrivals,
  departures,
  loading,
}: TodayArrivalsDeparturesProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState("arrivals");

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 bg-slate-200 rounded-xl" />
          <div className="h-32 bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  const tabItems = [
    {
      key: "arrivals",
      label: `Today's Arrivals (${arrivals.length})`,
      icon: <CalendarCheck className="h-4 w-4" />,
    },
    {
      key: "departures",
      label: `Today's Departures (${departures.length})`,
      icon: <CalendarX className="h-4 w-4" />,
    },
  ];

  return (
    <div className="group relative overflow-hidden rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all duration-200">
      {/* Card Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[var(--secondary)] rounded-xl border border-[var(--border)] self-start">
          <button
            type="button"
            onClick={() => setActiveTab("arrivals")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-[13.5px] font-bold transition-all cursor-pointer",
              activeTab === "arrivals"
                ? "bg-[var(--primary)] text-white shadow-sm"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            )}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Arriving Today</span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-xs font-bold",
                activeTab === "arrivals"
                  ? "bg-white/20 text-white"
                  : "bg-[var(--border)] text-[var(--foreground)]"
              )}
            >
              {arrivals.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("departures")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-[13.5px] font-bold transition-all cursor-pointer",
              activeTab === "departures"
                ? "bg-[var(--primary)] text-white shadow-sm"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            )}
          >
            <CalendarX className="w-4 h-4" />
            <span>Leaving Today</span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-xs font-bold",
                activeTab === "departures"
                  ? "bg-white/20 text-white"
                  : "bg-[var(--border)] text-[var(--foreground)]"
              )}
            >
              {departures.length}
            </span>
          </button>
        </div>

        <Link
          href="/bookings"
          className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 bg-red-50/80 hover:bg-red-100/80 px-2.5 py-1 rounded-lg border border-red-200/60 transition-all self-end sm:self-auto shadow-2xs"
        >
          <span>All Bookings</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {/* ARRIVALS CONTENT */}
      {activeTab === "arrivals" && (
        <div>
          {arrivals.length === 0 ? (
            <EmptyState
              size="sm"
              icon={<CalendarCheck className="h-7 w-7 text-slate-400" />}
              title="No arrivals scheduled for today"
              description="Confirmed bookings scheduled to arrive today will appear here for front-desk check-in."
              action={{
                label: "Create Booking",
                onClick: () => router.push("/bookings/new"),
              }}
              className="py-5 border border-dashed border-slate-200 rounded-xl"
            />
          ) : (
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {arrivals.map((arrival) => (
                <div
                  key={arrival.id}
                  className="group/item flex flex-col sm:flex-row sm:items-center justify-between p-2.5 sm:p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-red-50/30 hover:border-red-200 transition-all duration-150 gap-2.5 shadow-2xs"
                >
                  <div className="flex items-center gap-2.5">
                    {/* Luxury Avatar Initial */}
                    <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#881326] to-[#A4243B] flex items-center justify-center font-black text-[11px] text-white shadow-2xs shrink-0 border border-red-300/40">
                      {arrival.guestName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-[13px] text-slate-900 leading-tight">
                          {arrival.guestName}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-600 bg-white px-1.5 py-0.2 rounded border border-slate-200 shadow-2xs">
                          {arrival.bookingReference}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <BedDouble className="h-3 w-3 text-red-500" />
                          {arrival.roomNumber ? `Room ${arrival.roomNumber}` : "Unassigned"}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="flex items-center gap-1 font-medium">
                          <Clock className="h-3 w-3 text-slate-400" />
                          ETA {arrival.arrivalTime}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <StatusBadge
                      status={arrival.status === "confirmed" ? "confirmed" : "pending"}
                      size="sm"
                    />
                    <Link href={`/front-desk?action=checkin&id=${arrival.id}`}>
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-[11px] font-bold rounded-lg gap-1 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white shadow-2xs shadow-red-900/20"
                      >
                        <LogIn className="w-3 h-3" />
                        <span>Check In</span>
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DEPARTURES CONTENT */}
      {activeTab === "departures" && (
        <div>
          {departures.length === 0 ? (
            <EmptyState
              size="sm"
              icon={<CalendarX className="h-7 w-7 text-slate-400" />}
              title="No departures scheduled for today"
              description="In-house guests scheduled to depart today will appear here for check-out."
              className="py-5 border border-dashed border-slate-200 rounded-xl"
            />
          ) : (
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {departures.map((departure) => (
                <div
                  key={departure.id}
                  className="group/item flex flex-col sm:flex-row sm:items-center justify-between p-2.5 sm:p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-amber-50/30 hover:border-amber-200 transition-all duration-150 gap-2.5 shadow-2xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center font-black text-[11px] text-white shadow-2xs shrink-0 border border-amber-300/40">
                      {departure.guestName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-[13px] text-slate-900 leading-tight">
                          {departure.guestName}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-600 bg-white px-1.5 py-0.2 rounded border border-slate-200 shadow-2xs">
                          {departure.bookingReference}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <BedDouble className="h-3 w-3 text-amber-500" />
                          Room {departure.roomNumber || "---"}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="flex items-center gap-1 font-medium">
                          <Clock className="h-3 w-3 text-slate-400" />
                          Depart {departure.departureTime}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <StatusBadge status="pending" size="sm" />
                    <Link href={`/front-desk?action=checkout&id=${departure.id}`}>
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-[11px] font-bold rounded-lg gap-1 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white shadow-2xs shadow-amber-900/20"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>Check Out</span>
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
