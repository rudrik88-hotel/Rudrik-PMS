import * as React from "react";
import { cn } from "@/lib/utils";
import type { BadgeVariant } from "@/types";

/* ─── Token map: variant → CSS tokens ─── */
const badgeConfig: Record<string, { bg: string; text: string; dot: string }> = {
  available: {
    bg:   "bg-[var(--success-light)]",
    text: "text-[var(--success-foreground)]",
    dot:  "bg-[var(--success)]",
  },
  occupied: {
    bg:   "bg-[var(--purple-light)]",
    text: "text-[var(--purple-foreground)]",
    dot:  "bg-[var(--purple)]",
  },
  cleaning: {
    bg:   "bg-[var(--warning-light)]",
    text: "text-[var(--warning-foreground)]",
    dot:  "bg-[var(--warning)]",
  },
  maintenance: {
    bg:   "bg-[var(--danger-light)]",
    text: "text-[var(--danger-foreground)]",
    dot:  "bg-[var(--danger)]",
  },
  blocked: {
    bg:   "bg-[var(--purple-light)]",
    text: "text-[var(--purple-foreground)]",
    dot:  "bg-[var(--purple)]",
  },
  reserved: {
    bg:   "bg-[var(--info-light)]",
    text: "text-[var(--info-foreground)]",
    dot:  "bg-[var(--info)]",
  },
  confirmed: {
    bg:   "bg-[var(--success-light)]",
    text: "text-[var(--success-foreground)]",
    dot:  "bg-[var(--success)]",
  },
  pending: {
    bg:   "bg-[var(--warning-light)]",
    text: "text-[var(--warning-foreground)]",
    dot:  "bg-[var(--warning)]",
  },
  cancelled: {
    bg:   "bg-[var(--danger-light)]",
    text: "text-[var(--danger-foreground)]",
    dot:  "bg-[var(--danger)]",
  },
  checked_in: {
    bg:   "bg-[var(--primary-light)]",
    text: "text-[var(--primary-active)]",
    dot:  "bg-[var(--primary)]",
  },
  checked_out: {
    bg:   "bg-[var(--secondary)]",
    text: "text-[var(--foreground-muted)]",
    dot:  "bg-[var(--foreground-subtle)]",
  },
  paid: {
    bg:   "bg-[var(--success-light)]",
    text: "text-[var(--success-foreground)]",
    dot:  "bg-[var(--success)]",
  },
  partial: {
    bg:   "bg-[var(--warning-light)]",
    text: "text-[var(--warning-foreground)]",
    dot:  "bg-[var(--warning)]",
  },
  refunded: {
    bg:   "bg-[var(--info-light)]",
    text: "text-[var(--info-foreground)]",
    dot:  "bg-[var(--info)]",
  },
  success: {
    bg:   "bg-[var(--success-light)]",
    text: "text-[var(--success-foreground)]",
    dot:  "bg-[var(--success)]",
  },
  warning: {
    bg:   "bg-[var(--warning-light)]",
    text: "text-[var(--warning-foreground)]",
    dot:  "bg-[var(--warning)]",
  },
  danger: {
    bg:   "bg-[var(--danger-light)]",
    text: "text-[var(--danger-foreground)]",
    dot:  "bg-[var(--danger)]",
  },
  info: {
    bg:   "bg-[var(--info-light)]",
    text: "text-[var(--info-foreground)]",
    dot:  "bg-[var(--info)]",
  },
  default: {
    bg:   "bg-[var(--secondary)]",
    text: "text-[var(--foreground-muted)]",
    dot:  "bg-[var(--foreground-subtle)]",
  },
  due_out: {
    bg:   "bg-orange-100",
    text: "text-orange-700",
    dot:  "bg-orange-500",
  },
  no_show: {
    bg:   "bg-[var(--secondary)]",
    text: "text-[var(--foreground-subtle)]",
    dot:  "bg-[var(--foreground-subtle)]",
  },
  outline: {
    bg:   "bg-transparent border border-slate-200 dark:border-white/10",
    text: "text-[var(--foreground)]",
    dot:  "bg-slate-400",
  },
  secondary: {
    bg:   "bg-[var(--secondary)]",
    text: "text-[var(--foreground-muted)]",
    dot:  "bg-[var(--foreground-subtle)]",
  },
};

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant | "outline" | "secondary" | string;
  showDot?: boolean;
  size?: "sm" | "md";
}

const BADGE_LABELS: Record<string, string> = {
  available:   "Available",
  occupied:    "Occupied",
  cleaning:    "Cleaning",
  maintenance: "Maintenance",
  blocked:     "Blocked",
  reserved:    "Reserved",
  confirmed:   "Confirmed",
  pending:     "Pending",
  cancelled:   "Cancelled",
  checked_in:  "Checked In",
  checked_out: "Checked Out",
  paid:        "Paid",
  partial:     "Partial",
  refunded:    "Refunded",
  due_out:     "Due Out",
  no_show:     "No Show",
};

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", showDot = true, size = "md", children, ...props }, ref) => {
    const config = badgeConfig[variant] || badgeConfig["default"] || {
      bg: "bg-[var(--secondary)]",
      text: "text-[var(--foreground-muted)]",
      dot: "bg-slate-400",
    };
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center gap-1.5 font-semibold rounded-[var(--radius-full)]",
          size === "sm"
            ? "text-[10.5px] px-2 py-0.5"
            : "text-[11.5px] px-2.5 py-[3px]",
          config.bg,
          config.text,
          className
        )}
        {...props}
      >
        {showDot && (
          <span
            className={cn(
              "shrink-0 rounded-full",
              size === "sm" ? "h-1.5 w-1.5" : "h-[7px] w-[7px]",
              config.dot
            )}
          />
        )}
        {children ?? BADGE_LABELS[variant] ?? variant}
      </span>
    );
  }
);
Badge.displayName = "Badge";

// StatusBadge: convenience wrapper
const StatusBadge = ({ status, ...props }: { status: BadgeVariant } & Omit<BadgeProps, "variant">) => (
  <Badge variant={status} {...props} />
);

export { Badge, StatusBadge, badgeConfig };
export type { BadgeVariant, BadgeProps };
