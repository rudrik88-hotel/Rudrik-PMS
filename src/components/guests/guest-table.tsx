"use client";

import * as React from "react";
import Link from "next/link";
import { GuestCRM } from "@/lib/guests/types";
import { GuestStatusBadge } from "./guest-status-badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Eye, Edit2, ChevronLeft, ChevronRight, BedDouble, Calendar, Sparkles, Phone, Mail, Globe } from "lucide-react";

interface GuestTableProps {
  guests: GuestCRM[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (newPage: number) => void;
}

export function GuestTable({
  guests,
  total,
  page,
  pageSize,
  onPageChange,
}: GuestTableProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (guests.length === 0) {
    return (
      <div className="stayhub-card p-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Sparkles className="h-8 w-8 text-slate-400" />
        </div>
        <p className="font-bold text-slate-800 text-base">No guest records found</p>
        <p className="text-slate-400 text-sm mt-1">Try adjusting your search or add a new guest profile.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Table header row - visible on larger screens */}
      <div className="hidden lg:grid grid-cols-[2fr_1.5fr_1fr_80px_1fr_1fr_1fr_120px] gap-4 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#6E0F1E] via-[#881326] to-[#A4243B] dark:from-[#3D101B] dark:via-[#581829] dark:to-[#722036] border-b-2 border-[#C59B4E] text-[11.5px] font-bold uppercase tracking-wider text-[#FFFBF4] shadow-sm">
        <span>Guest Profile</span>
        <span>Contact</span>
        <span>Nationality</span>
        <span className="text-center">Stays</span>
        <span>Last Visit</span>
        <span>Current Room</span>
        <span>Status</span>
        <span className="text-right">Actions</span>
      </div>

      {/* Guest rows */}
      <div className="space-y-2">
        {guests.map((guest, idx) => {
          const fullName = `${guest.title ? `${guest.title} ` : ""}${guest.first_name} ${guest.last_name}`;
          const isVip = Boolean(guest.stats?.isReturning || (guest.stats?.totalStays && guest.stats.totalStays > 1));
          const isInHouse = Boolean(guest.current_stay);

          return (
            <div
              key={guest.id}
              className={`group relative flex flex-col lg:grid lg:grid-cols-[2fr_1.5fr_1fr_80px_1fr_1fr_1fr_120px] gap-4 items-center px-5 py-4 rounded-2xl border transition-all duration-180 hover:shadow-md hover:border-[#C59B4E]/60 hover:-translate-y-px ${
                isInHouse
                  ? "border-emerald-500/35 bg-gradient-to-r from-emerald-500/[0.08] via-[var(--card)] to-[var(--card)] border-l-4 border-l-emerald-500"
                  : idx % 2 === 1
                  ? "border-[var(--border)] bg-[#FDF4F5] dark:bg-[var(--card)]"
                  : "border-[var(--border)] bg-[var(--card)]"
              }`}
            >
              {/* Guest avatar + name */}
              <div className="flex items-center gap-3 w-full lg:w-auto">
                <div className="relative shrink-0">
                  <Avatar
                    name={`${guest.first_name} ${guest.last_name}`}
                    size="md"
                    className={isVip ? "ring-2 ring-amber-400 ring-offset-1" : ""}
                  />
                  {isVip && (
                    <span className="absolute -bottom-1 -right-1 h-5 w-5 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center shadow-sm">
                      <Sparkles className="h-2.5 w-2.5 text-white" />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/guests/${guest.id}`}
                      className="font-bold text-sm text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors truncate max-w-[180px]"
                    >
                      {fullName}
                    </Link>
                    {isVip && (
                      <span className="shrink-0 text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        VIP
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[var(--foreground-muted)] truncate block">
                    {guest.company_name || "Leisure Guest"}
                  </span>
                </div>
              </div>

              {/* Contact */}
              <div className="hidden lg:block">
                {guest.email ? (
                  <div className="flex items-center gap-1.5 text-xs text-[var(--foreground-muted)]">
                    <Mail className="h-3.5 w-3.5 text-[#881326] dark:text-[#E6CA8B] shrink-0" />
                    <span className="truncate max-w-[180px]">{guest.email}</span>
                  </div>
                ) : (
                  <span className="text-[var(--foreground-subtle)] italic text-xs">No email</span>
                )}
                {guest.phone && (
                  <div className="flex items-center gap-1.5 text-xs text-[var(--foreground)] mt-0.5">
                    <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-mono font-medium">{guest.phone}</span>
                  </div>
                )}
              </div>

              {/* Nationality */}
              <div className="hidden lg:block">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#881326]/10 text-[#881326] dark:bg-[#C59B4E]/15 dark:text-[#E6CA8B] border border-[#881326]/20 dark:border-[#C59B4E]/25">
                  <Globe className="h-3 w-3" />
                  {guest.nationality || "Indian"}
                </span>
              </div>

              {/* Stays */}
              <div className="hidden lg:flex flex-col items-center">
                <span className="text-base font-black text-[var(--foreground)]">
                  {guest.stats?.totalStays || 0}
                </span>
                <span className="text-[10.5px] text-[var(--foreground-muted)] font-medium leading-none">
                  {guest.stats?.totalNights ? `${guest.stats.totalNights}n` : "stays"}
                </span>
              </div>

              {/* Last Visit */}
              <div className="hidden lg:block">
                {guest.stats?.lastVisitDate ? (
                  <div className="flex items-center gap-1.5 text-xs text-[var(--foreground-muted)]">
                    <Calendar className="h-3.5 w-3.5 text-[#C59B4E]" />
                    <span className="font-medium">
                      {new Date(guest.stats.lastVisitDate).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                ) : (
                  <span className="text-[var(--foreground-subtle)] italic text-xs">First visit</span>
                )}
              </div>

              {/* Current Room */}
              <div className="hidden lg:block">
                {guest.current_stay ? (
                  <Link
                    href={`/front-desk/stays/${guest.current_stay.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:opacity-95 transition-all shadow-sm"
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-70" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
                    </span>
                    <BedDouble className="h-3.5 w-3.5" />
                    Room {guest.current_stay.room_number}
                  </Link>
                ) : (
                  <span className="text-[var(--foreground-subtle)] text-sm">—</span>
                )}
              </div>

              {/* Status */}
              <div className="hidden lg:block">
                <GuestStatusBadge status={guest.status} isReturning={guest.stats?.isReturning} />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 lg:ml-auto w-full lg:w-auto mt-2 lg:mt-0">
                <Link href={`/guests/${guest.id}`}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 px-3.5 text-xs font-bold gap-1.5 rounded-xl"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View</span>
                  </Button>
                </Link>

                <Link href={`/guests/${guest.id}/edit`}>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="h-9 w-9 p-0 rounded-xl"
                    title="Edit Guest Profile"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-1 pt-1">
        <span className="text-xs text-[var(--foreground-muted)]">
          Showing{" "}
          <span className="font-semibold text-[var(--foreground)]">
            {total === 0 ? 0 : (page - 1) * pageSize + 1}
          </span>{" "}
          to{" "}
          <span className="font-semibold text-[var(--foreground)]">
            {Math.min(page * pageSize, total)}
          </span>{" "}
          of <span className="font-semibold text-[var(--foreground)]">{total}</span> guests
        </span>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="h-9 px-3 text-xs gap-1 rounded-xl"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Previous</span>
          </Button>
          <span className="text-xs font-bold text-[var(--foreground)] px-2">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="h-9 px-3 text-xs gap-1 rounded-xl"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
