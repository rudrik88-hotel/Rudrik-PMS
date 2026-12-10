"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { RefreshCw, LogIn, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/context";

interface SessionRecoveryCardProps {
  title?: string;
  description?: string;
}

export function SessionRecoveryCard({
  title,
  description,
}: SessionRecoveryCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, authError, refreshAuth } = useAuth();
  const [retrying, setRetrying] = React.useState(false);

  const isSessionMissing = !user && !authError;
  const resolvedTitle =
    title ||
    (isSessionMissing ? "Session Verification Required" : "Connection Interrupted");
  const resolvedDescription =
    description ||
    authError ||
    "Your browser could not verify your active staff session on this device. Retry loading or sign in again.";

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await refreshAuth(true);
    } finally {
      setRetrying(false);
    }
  };

  const handleSignIn = () => {
    const target = pathname && pathname !== "/login" ? `/login?redirectTo=${encodeURIComponent(pathname)}` : "/login";
    router.push(target);
  };

  return (
    <div className="py-10 px-4">
      <div className="rounded-2xl bg-white dark:bg-card border border-[var(--border)] p-6 sm:p-10 max-w-md mx-auto shadow-xs text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center">
          <WifiOff className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base sm:text-lg font-bold text-[var(--foreground)]">
            {resolvedTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--foreground-muted)] leading-relaxed">
            {resolvedDescription}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleRetry}
            loading={retrying}
            className="w-full sm:w-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Connection
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignIn}
            className="w-full sm:w-auto"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In Again
          </Button>
        </div>
      </div>
    </div>
  );
}
