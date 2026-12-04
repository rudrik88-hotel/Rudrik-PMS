"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { GuestCRM } from "@/lib/guests/types";
import { fetchGuestById } from "@/lib/guests/queries";
import { GuestForm } from "@/components/guests";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { ArrowLeft, UserCog } from "lucide-react";

export default function EditGuestPage() {
  const params = useParams();
  const router = useRouter();
  const guestId = params?.guestId as string;

  const { currentProperty, loading: authLoading } = useAuth();
  const supabase = React.useMemo(() => createClient(), []);
  const activePropertyId = currentProperty?.property_id;

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [guest, setGuest] = React.useState<GuestCRM | null>(null);

  const loadGuest = React.useCallback(async () => {
    if (!activePropertyId || !guestId) return;

    setLoading(true);
    setError(null);
    try {
      const data = await fetchGuestById(supabase, activePropertyId, guestId);
      if (!data) {
        setError("Guest profile not found.");
        return;
      }
      setGuest(data);
    } catch (err: unknown) {
      console.error("EditGuestPage load error:", err);
      setError(err instanceof Error ? err.message : "Failed to load guest.");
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

  if (authLoading || (loading && !guest)) {
    return <LoadingState message="Loading guest profile for editing..." />;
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
          title="Guest Not Found"
          description={error || "Unable to locate the specified guest profile."}
          onRetry={loadGuest}
        />
      </div>
    );
  }

  const fullName = `${guest.first_name} ${guest.last_name}`;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#18080C] via-[#34101A] to-[#4A1522] px-6 sm:px-7 pt-6 pb-5 shadow-xl border border-[#E6CA8B]/20">
        <div className="absolute -top-10 -right-10 w-48 h-48 bg-[#881326]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E6CA8B] bg-amber-400/10 border border-[#E6CA8B]/30 px-2.5 py-1 rounded-full mb-2.5">
              <UserCog className="h-3 w-3" />
              <span>Edit Guest Profile</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-white tracking-tight">
              {fullName}
            </h1>
            <p className="text-xs sm:text-sm text-white/75 mt-1">
              Update personal details, identity documentation, contact information, and preferences.
            </p>
          </div>

          <Link href={`/guests/${guest.id}`} className="shrink-0">
            <button
              type="button"
              className="h-9.5 px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold text-white bg-white/12 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#E6CA8B]" />
              <span>Back to Profile</span>
            </button>
          </Link>
        </div>
      </div>

      <GuestForm
        propertyId={activePropertyId!}
        initialData={guest}
        mode="edit"
        onSuccess={() => router.push(`/guests/${guest.id}`)}
        onCancel={() => router.push(`/guests/${guest.id}`)}
      />
    </div>
  );
}
