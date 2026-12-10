"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

interface RouteTransitionStageProps {
  children: React.ReactNode;
}

/**
 * Lightweight GPU-only page entrance wrapper so switching routes snaps in smoothly
 * without ever hiding sidebar/topbar navigation or causing layout thrash.
 */
export function RouteTransitionStage({ children }: RouteTransitionStageProps) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-stage-enter">
      {children}
    </div>
  );
}
