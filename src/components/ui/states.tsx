import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

// --- Empty State ---
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  className?: string;
  size?: "sm" | "md" | "lg";
}

const EmptyState = ({ icon, title, description, action, className, size = "md" }: EmptyStateProps) => (
  <div
    className={cn(
      "flex flex-col items-center justify-center text-center",
      size === "sm" ? "py-8 px-4" : size === "lg" ? "py-20 px-8" : "py-14 px-6",
      className
    )}
  >
    {icon ? (
      <div className="mb-4 text-[var(--foreground-subtle)]">{icon}</div>
    ) : (
      <div className="mb-4 h-14 w-14 rounded-2xl bg-[var(--secondary)] flex items-center justify-center text-[var(--foreground-subtle)]">
        <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4m0 4h.01" />
        </svg>
      </div>
    )}
    <h3 className={cn("font-bold text-[var(--foreground)]", size === "sm" ? "text-sm" : "text-base")}>
      {title}
    </h3>
    {description && (
      <p className="text-xs sm:text-[13px] text-[var(--foreground-muted)] mt-1.5 max-w-md leading-relaxed">
        {description}
      </p>
    )}
    {action && (
      <Button variant="primary" size="sm" className="mt-5" onClick={action.onClick}>
        {action.label}
      </Button>
    )}
  </div>
);

// --- Loading State ---
interface LoadingStateProps {
  message?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const LoadingState = ({ message = "Loading...", className, size = "md" }: LoadingStateProps) => {
  if (size === "sm") {
    return (
      <div
        className={cn("flex items-center justify-center gap-3 py-5", className)}
        role="status"
        aria-live="polite"
      >
        <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#18080C] via-[#421420] to-[#881326] border border-[#E6CA8B]/50 flex items-center justify-center shadow-sm shrink-0">
          <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4 text-white" aria-hidden="true">
            <path
              d="M5 19.5V5.5C5 4.67 5.67 4 6.5 4H13C15.48 4 17.5 5.8 17.5 8.1C17.5 9.95 16.2 11.5 14.35 12.02L18 19.5H14.8L11.6 13H7.8V19.5H5ZM7.8 10.6H12.7C13.9 10.6 14.7 9.8 14.7 8.4C14.7 7.1 13.9 6.3 12.7 6.3H7.8V10.6Z"
              fill="currentColor"
            />
            <circle cx="19" cy="5.5" r="2" fill="#E6CA8B" />
          </svg>
        </div>
        <div className="flex flex-col items-start gap-1">
          {message && (
            <span className="text-xs font-bold text-[var(--foreground)]">{message}</span>
          )}
          <div className="h-1 w-28 rounded-full bg-[var(--secondary)] overflow-hidden relative">
            <div
              className="rudrik-loader-bar h-full w-1/2 rounded-full"
              style={{ background: "linear-gradient(90deg, #881326, #D4AF37, #F3E7CC)" }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center px-6",
        size === "lg" ? "py-20" : "py-14",
        className
      )}
      role="status"
      aria-live="polite"
    >
      {/* Designer Rudrik Crest Card */}
      <div className="relative flex flex-col items-center">
        {/* Soft radiant gold aura */}
        <div
          className="pointer-events-none absolute -top-4 h-24 w-24 rounded-full opacity-60 blur-xl"
          style={{
            background: "radial-gradient(circle, rgba(212,175,55,0.45) 0%, rgba(136,19,38,0.18) 65%, transparent 100%)",
          }}
          aria-hidden="true"
        />

        {/* Monogram Emblem */}
        <div
          className={cn(
            "rudrik-loader-crest relative flex items-center justify-center rounded-2xl border border-[#E6CA8B]/55",
            "bg-gradient-to-br from-[#18080C] via-[#2C0F17] to-[#6E0F1E] text-white",
            size === "lg" ? "h-16 w-16" : "h-14 w-14"
          )}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={size === "lg" ? "h-8 w-8" : "h-7 w-7"}
            aria-hidden="true"
          >
            <path
              d="M4.5 20V5.5C4.5 4.67 5.17 4 6 4H13C15.76 4 18 6.01 18 8.5C18 10.52 16.54 12.22 14.5 12.79L18.5 20H15.1L11.55 13.2H7.2V20H4.5ZM7.2 10.6H12.75C14.08 10.6 15 9.72 15 8.5C15 7.28 14.08 6.4 12.75 6.4H7.2V10.6Z"
              fill="currentColor"
            />
            <circle cx="19.5" cy="5.5" r="2.1" fill="#E6CA8B" />
          </svg>
        </div>

        {/* Gold Sweep Ribbon */}
        <div className="mt-5 h-1.5 w-44 rounded-full bg-[#881326]/15 dark:bg-white/10 border border-[#C59B4E]/25 overflow-hidden relative shadow-inner">
          <div
            className="rudrik-loader-bar h-full w-2/5 rounded-full"
            style={{
              background: "linear-gradient(90deg, #881326 0%, #D4AF37 55%, #F3E7CC 100%)",
            }}
          />
        </div>

        {/* Brand Eyebrow & Message */}
        <div className="mt-3.5 flex items-center gap-1.5">
          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[#881326] dark:text-[#E6CA8B]">
            Rudrik Hotel PMS
          </span>
          <span className="flex items-center gap-1 ml-1" aria-hidden="true">
            <span className="rudrik-loader-dot-1 h-1.5 w-1.5 rounded-full bg-[#C59B4E]" />
            <span className="rudrik-loader-dot-2 h-1.5 w-1.5 rounded-full bg-[#881326] dark:bg-[#E6CA8B]" />
            <span className="rudrik-loader-dot-3 h-1.5 w-1.5 rounded-full bg-[#C59B4E]" />
          </span>
        </div>

        {message && (
          <p className="text-[13px] font-semibold text-[var(--foreground-muted)] mt-1.5 max-w-xs">
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

// --- Skeleton Loader ---
const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("skeleton", className)} />
);

// --- Error State ---
interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}

const ErrorState = ({
  title = "Something went wrong",
  description = "An unexpected error occurred. Please try again.",
  onRetry,
  className,
}: ErrorStateProps) => (
  <div
    className={cn("flex flex-col items-center justify-center text-center py-14 px-6", className)}
    role="alert"
  >
    <div className="mb-4 h-14 w-14 rounded-2xl bg-[var(--danger-light)] flex items-center justify-center text-[var(--danger)]">
      <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4m0 4h.01" />
      </svg>
    </div>
    <h3 className="text-[15px] font-semibold text-[var(--foreground)]">{title}</h3>
    <p className="text-[12.5px] text-[var(--foreground-muted)] mt-1.5 max-w-xs leading-relaxed">
      {description}
    </p>
    {onRetry && (
      <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
        Try Again
      </Button>
    )}
  </div>
);

export { EmptyState, LoadingState, Skeleton, ErrorState };
