import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface AppLogoProps {
  variant?: "full" | "mark" | "white" | "badge" | "dark";
  size?: "sm" | "md" | "lg";
  href?: string;
  className?: string;
  showText?: boolean;
  collapsed?: boolean;
}

export function AppLogo({
  variant = "full",
  size = "md",
  href,
  className,
  showText = true,
  collapsed = false,
}: AppLogoProps) {
  const isLightSurface = variant === "full" || variant === "badge";
  const markSize =
    size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8.5 w-8.5";
  const titleSize =
    size === "sm" ? "text-[13.5px]" : size === "lg" ? "text-lg" : "text-[15px]";
  const subSize =
    size === "sm" ? "text-[9px]" : size === "lg" ? "text-[10.5px]" : "text-[9.5px]";

  const content = (
    <div
      className={cn(
        "flex items-center gap-2.5 select-none transition-transform duration-150 group",
        variant === "badge" &&
          "bg-white/95 rounded-xl px-2.5 py-1 border border-slate-200/80 shadow-md shadow-black/15",
        className
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-center rounded-xl shrink-0 shadow-sm",
          "bg-gradient-to-br from-[#881326] via-[#A4243B] to-[#560A16] text-white",
          "ring-1 ring-[#E6CA8B]/45",
          markSize
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-[62%] w-[62%]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 20V5.5C4 4.67 4.67 4 5.5 4H13C15.76 4 18 6.01 18 8.5C18 10.52 16.54 12.22 14.5 12.79L18.5 20H15.1L11.55 13.2H7V20H4ZM7 10.6H12.75C14.08 10.6 15 9.72 15 8.5C15 7.28 14.08 6.4 12.75 6.4H7V10.6Z"
            fill="currentColor"
          />
          <circle cx="19.5" cy="5.5" r="2" fill="#E6CA8B" />
        </svg>
      </div>

      {showText && !collapsed && variant !== "mark" && (
        <div className="flex flex-col leading-none min-w-0">
          <span
            className={cn(
              "font-serif font-bold tracking-tight truncate",
              titleSize,
              isLightSurface ? "text-[#181113]" : "text-white"
            )}
          >
            Rudrik
          </span>
          <span
            className={cn(
              "font-bold uppercase tracking-[0.16em] mt-0.5 truncate",
              subSize,
              isLightSurface ? "text-[#881326]" : "text-[#E6CA8B]"
            )}
          >
            Hotel PMS
          </span>
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="Rudrik Hotel PMS Home"
        className="inline-flex focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 rounded-xl"
      >
        {content}
      </Link>
    );
  }

  return content;
}
