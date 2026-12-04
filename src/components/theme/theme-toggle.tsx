"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme-provider";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  variant?: "topbar" | "pill";
}

const noopSubscribe = () => () => {};

export function ThemeToggle({ className, variant = "topbar" }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className={cn(
          "inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer",
          "border border-white/15 bg-white/10 hover:bg-white/20 text-[#F3E7CC]",
          className
        )}
      >
        {mounted && isDark ? (
          <>
            <Sun className="h-3.5 w-3.5 text-[#E6CA8B]" />
            <span>Light Mode</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5 text-[#E6CA8B]" />
            <span>Dark Mode</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={mounted && isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      aria-label={mounted && isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={cn(
        "relative flex items-center justify-center h-8.5 w-8.5 sm:h-9 sm:w-9 rounded-xl",
        "border border-white/[0.12] bg-white/[0.06] hover:bg-[#A4243B]/30 hover:border-[#E6CA8B]/45",
        "text-[#F3E7CC] transition-all duration-150 cursor-pointer shrink-0",
        className
      )}
    >
      {mounted && isDark ? (
        <Sun className="h-4 w-4 text-[#E6CA8B] transition-transform duration-200" />
      ) : (
        <Moon className="h-4 w-4 text-[#E6CA8B] transition-transform duration-200" />
      )}
    </button>
  );
}
