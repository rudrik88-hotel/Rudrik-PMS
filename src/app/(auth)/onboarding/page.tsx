"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function OnboardingPage() {
  const router = useRouter();

  return (
    <div className="w-full max-w-lg mx-auto py-16">
      <div className="stayhub-card p-8 bg-white rounded-[var(--radius-xl)] border border-[var(--border)] shadow-[var(--shadow-xl)] text-center space-y-4">
        <div className="h-12 w-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto border border-amber-500/20">
          <Building2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          New Hotel Creation Disabled
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Creating new hotel properties from the application is disabled. Please sign in and switch to one of the configured properties.
        </p>
        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            variant="primary"
            onClick={() => router.replace("/dashboard")}
          >
            Return to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
