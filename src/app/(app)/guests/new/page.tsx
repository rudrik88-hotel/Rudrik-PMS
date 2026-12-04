"use client";

import * as React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import { GuestForm } from "@/components/guests";
import { LoadingState } from "@/components/ui/states";
import { ArrowLeft, UserPlus } from "lucide-react";

export default function NewGuestPage() {
  const { currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  if (authLoading) {
    return <LoadingState message="Authenticating session..." />;
  }

  if (!activePropertyId) {
    return (
      <div className="p-8 text-center text-xs text-[var(--foreground-muted)]">
        Please select an active hotel property first.
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#18080C] via-[#34101A] to-[#4A1522] px-6 sm:px-7 pt-6 pb-5 shadow-xl border border-[#E6CA8B]/20">
        <div className="absolute -top-10 -right-10 w-48 h-48 bg-[#881326]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E6CA8B] bg-amber-400/10 border border-[#E6CA8B]/30 px-2.5 py-1 rounded-full mb-2.5">
              <UserPlus className="h-3 w-3" />
              <span>New Guest CRM Profile</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-white tracking-tight">
              Register New Guest
            </h1>
            <p className="text-xs sm:text-sm text-white/75 mt-1">
              Create a comprehensive guest profile with identity, address, corporate details, and preferences.
            </p>
          </div>

          <Link href="/guests" className="shrink-0">
            <button
              type="button"
              className="h-9.5 px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold text-white bg-white/12 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#E6CA8B]" />
              <span>Back to Guests</span>
            </button>
          </Link>
        </div>
      </div>

      <GuestForm propertyId={activePropertyId} mode="create" />
    </div>
  );
}
