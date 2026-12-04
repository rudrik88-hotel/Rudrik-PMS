import * as React from "react";
import { LoadingState } from "@/components/ui/states";

export default function AppRouteLoading() {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Centered Designer Rudrik Loader Card */}
      <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--card-shadow)]">
        <LoadingState size="lg" message="Preparing workspace view..." className="py-14" />
      </div>

      {/* Soft Preview Placeholder Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 opacity-70">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-xl p-5 border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--card-shadow)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="skeleton h-3.5 w-24 rounded" />
              <div className="skeleton h-8 w-8 rounded-lg" />
            </div>
            <div className="skeleton h-7 w-20 rounded-md" />
            <div className="skeleton h-3 w-32 rounded opacity-70" />
          </div>
        ))}
      </div>
    </div>
  );
}
