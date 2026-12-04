"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, AlertCircle, CheckCircle2, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

// ============================================================
// REUSABLE FORM SHELL PRIMITIVES
// Consistent, warm, high-clarity form layouts across the PMS.
// ============================================================

export type FormSectionAccent = "garnet" | "sky" | "emerald" | "amber" | "violet" | "teal";

const SECTION_ACCENT_STYLES: Record<
  FormSectionAccent,
  {
    headerBg: string;
    iconBg: string;
    stepBadge: string;
  }
> = {
  garnet: {
    headerBg: "bg-gradient-to-r from-[#881326]/[0.07] via-[#A4243B]/[0.04] to-transparent dark:from-[#881326]/20",
    iconBg: "bg-gradient-to-br from-[#881326] to-[#A4243B] text-[#F3E7CC]",
    stepBadge: "bg-[#881326] text-white",
  },
  sky: {
    headerBg: "bg-gradient-to-r from-sky-500/[0.08] via-blue-500/[0.03] to-transparent dark:from-sky-500/15",
    iconBg: "bg-gradient-to-br from-sky-500 to-blue-600 text-white",
    stepBadge: "bg-sky-600 text-white",
  },
  emerald: {
    headerBg: "bg-gradient-to-r from-emerald-500/[0.08] via-teal-500/[0.03] to-transparent dark:from-emerald-500/15",
    iconBg: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white",
    stepBadge: "bg-emerald-600 text-white",
  },
  amber: {
    headerBg: "bg-gradient-to-r from-amber-500/[0.09] via-orange-500/[0.03] to-transparent dark:from-amber-500/15",
    iconBg: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
    stepBadge: "bg-amber-600 text-white",
  },
  violet: {
    headerBg: "bg-gradient-to-r from-violet-500/[0.08] via-purple-500/[0.03] to-transparent dark:from-violet-500/15",
    iconBg: "bg-gradient-to-br from-violet-500 to-purple-600 text-white",
    stepBadge: "bg-violet-600 text-white",
  },
  teal: {
    headerBg: "bg-gradient-to-r from-teal-500/[0.08] via-cyan-500/[0.03] to-transparent dark:from-teal-500/15",
    iconBg: "bg-gradient-to-br from-teal-500 to-emerald-600 text-white",
    stepBadge: "bg-teal-600 text-white",
  },
};

interface FormHeroBannerProps {
  badgeText: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  backHref: string;
  backLabel?: string;
  rightSlot?: React.ReactNode;
}

export function FormHeroBanner({
  badgeText,
  title,
  description,
  icon,
  backHref,
  backLabel = "Back",
  rightSlot,
}: FormHeroBannerProps) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl px-6 py-6 border border-[#E6CA8B]/20 shadow-xl text-white"
      style={{
        background: "linear-gradient(150deg, #18080C 0%, #280D14 55%, #421420 100%)",
      }}
    >
      <div
        className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(230,202,139,0.18) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 text-[#F3E7CC] border border-white/15 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </Link>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#E6CA8B] bg-[#E6CA8B]/12 border border-[#E6CA8B]/30">
              {badgeText}
            </span>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#F3E7CC] text-[#18080C] flex items-center justify-center shrink-0 shadow-md mt-0.5">
              {icon}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                {title}
              </h1>
              <p className="text-xs sm:text-sm text-[#F3E7CC]/75 mt-1 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
}

interface FormSectionCardProps {
  step?: number;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: FormSectionAccent;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function FormSectionCard({
  step,
  title,
  subtitle,
  icon,
  accent = "garnet",
  headerRight,
  children,
  className,
}: FormSectionCardProps) {
  const styles = SECTION_ACCENT_STYLES[accent];
  return (
    <section
      className={cn(
        "rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden",
        className
      )}
    >
      <div
        className={cn(
          "px-5 py-3.5 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2",
          styles.headerBg
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={cn(
              "h-9 w-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs",
              styles.iconBg
            )}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {step !== undefined && (
                <span
                  className={cn(
                    "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full",
                    styles.stepBadge
                  )}
                >
                  Step {step}
                </span>
              )}
              <h2 className="text-[15px] font-extrabold text-[var(--foreground)] tracking-tight truncate">
                {title}
              </h2>
            </div>
            {subtitle && (
              <p className="text-xs text-[var(--foreground-muted)] mt-0.5 leading-snug">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>

      <div className="p-5 sm:p-6 space-y-4">{children}</div>
    </section>
  );
}

interface FormErrorBannerProps {
  message: string | null | undefined;
}

export function FormErrorBanner({ message }: FormErrorBannerProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 text-xs sm:text-sm font-medium"
    >
      <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
      <span>{message}</span>
    </div>
  );
}

export interface PillOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  activeClass?: string;
}

interface ChoicePillGroupProps<T extends string> {
  options: PillOption<T>[];
  value: T;
  onChange: (val: T) => void;
  columns?: 2 | 3 | 4 | "auto";
  disabled?: boolean;
}

export function ChoicePillGroup<T extends string>({
  options,
  value,
  onChange,
  columns = "auto",
  disabled,
}: ChoicePillGroupProps<T>) {
  const gridClass =
    columns === "auto"
      ? "flex flex-wrap gap-2"
      : columns === 2
      ? "grid grid-cols-2 gap-2.5"
      : columns === 3
      ? "grid grid-cols-2 sm:grid-cols-3 gap-2.5"
      : "grid grid-cols-2 sm:grid-cols-4 gap-2";

  return (
    <div className={gridClass}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50",
              columns === "auto" ? "min-h-[40px]" : "",
              selected
                ? opt.activeClass ||
                    "bg-[#881326] text-white border-[#881326] shadow-sm shadow-rose-950/20"
                : "bg-[var(--secondary)]/65 hover:bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)]"
            )}
          >
            <div className="text-xs sm:text-[13px] font-bold leading-tight">{opt.label}</div>
            {opt.hint && (
              <div
                className={cn(
                  "text-[10.5px] mt-0.5 leading-snug",
                  selected ? "text-white/85" : "text-[var(--foreground-muted)]"
                )}
              >
                {opt.hint}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  unitLabel?: string;
}

export function QuantityStepper({
  value,
  min = 0,
  max = 99,
  onChange,
  unitLabel,
}: QuantityStepperProps) {
  return (
    <div className="flex items-center justify-between h-11 px-2 rounded-xl border-[1.5px] border-[var(--input-border)] bg-[var(--input-bg)] shadow-2xs">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="h-8 w-8 rounded-lg flex items-center justify-center bg-[var(--secondary)] hover:bg-[var(--secondary-hover)] text-[var(--foreground)] disabled:opacity-40 transition-colors cursor-pointer"
        aria-label="Decrease count"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <div className="flex items-baseline gap-1 px-2">
        <span className="text-base font-extrabold text-[var(--foreground)] tabular-nums">
          {value}
        </span>
        {unitLabel && (
          <span className="text-[11px] font-medium text-[var(--foreground-muted)]">
            {unitLabel}
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="h-8 w-8 rounded-lg flex items-center justify-center bg-[#881326] hover:bg-[#6E0F1E] text-white disabled:opacity-40 transition-colors cursor-pointer"
        aria-label="Increase count"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export interface StaffPickerMember {
  id: string;
  name: string;
  subtitle?: string;
}

interface StaffPickerGridProps {
  members: StaffPickerMember[];
  value: string;
  onChange: (id: string) => void;
  allowUnassigned?: boolean;
  unassignedLabel?: string;
  disabled?: boolean;
}

/**
 * Tappable visual staff assignment grid with initials & role subtitle.
 */
export function StaffPickerGrid({
  members,
  value,
  onChange,
  allowUnassigned = false,
  unassignedLabel = "Leave Unassigned",
  disabled,
}: StaffPickerGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
      {allowUnassigned && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange("")}
          className={cn(
            "flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer",
            value === ""
              ? "border-[#881326] bg-[#881326]/[0.07] ring-2 ring-[#881326]/20"
              : "border-dashed border-[var(--border)] bg-[var(--secondary)]/40 hover:bg-[var(--secondary)]"
          )}
        >
          <span className="h-8 w-8 rounded-lg bg-[var(--secondary)] text-[var(--foreground-muted)] flex items-center justify-center text-xs font-bold shrink-0">
            —
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[var(--foreground)] truncate">{unassignedLabel}</p>
            <p className="text-[10.5px] text-[var(--foreground-muted)] truncate">
              Open in team queue
            </p>
          </div>
          {value === "" && <CheckCircle2 className="h-4 w-4 text-[#881326] shrink-0" />}
        </button>
      )}

      {members.map((m) => {
        const selected = value === m.id;
        const initials = m.name
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();

        return (
          <button
            key={m.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(m.id)}
            className={cn(
              "flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer",
              selected
                ? "border-[#881326] bg-[#881326]/[0.07] dark:bg-[#881326]/20 ring-2 ring-[#881326]/25 shadow-2xs"
                : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
            )}
          >
            <span
              className={cn(
                "h-8 w-8 rounded-lg flex items-center justify-center text-[11px] font-extrabold shrink-0",
                selected
                  ? "bg-gradient-to-br from-[#881326] to-[#A4243B] text-white"
                  : "bg-[#881326]/12 text-[#881326] dark:bg-[#E6CA8B]/15 dark:text-[#E6CA8B]"
              )}
            >
              {initials || "ST"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[var(--foreground)] truncate">{m.name}</p>
              {m.subtitle && (
                <p className="text-[10.5px] text-[var(--foreground-muted)] truncate">
                  {m.subtitle}
                </p>
              )}
            </div>
            {selected && (
              <CheckCircle2 className="h-4 w-4 text-[#881326] dark:text-[#E6CA8B] shrink-0" />
            )}
          </button>
        );
      })}
    </div>
  );
}

