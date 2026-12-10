import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 font-semibold select-none cursor-pointer",
    "transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-[110ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2",
    "whitespace-nowrap text-sm rounded-[var(--radius-md)]",
  ],
  {
    variants: {
      variant: {
        // Primary Royal Garnet Claret — main CTAs
        primary: [
          "bg-[var(--primary)] text-white shadow-[var(--shadow-xs)]",
          "hover:bg-[var(--primary-hover)] active:bg-[var(--primary-active)]",
          "hover:shadow-[var(--shadow-sm)]",
        ],
        // Surface button with subtle border — secondary actions
        secondary: [
          "bg-[var(--card)] text-[var(--secondary-foreground)] border border-[var(--border)]",
          "hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]",
          "shadow-[var(--shadow-xs)]",
        ],
        // Border only
        outline: [
          "border border-[var(--border)] bg-transparent text-[var(--foreground)]",
          "hover:bg-[var(--secondary)] hover:border-[var(--border-strong)]",
        ],
        // No background
        ghost: [
          "text-[var(--foreground-muted)] bg-transparent",
          "hover:bg-[var(--secondary)] hover:text-[var(--foreground)]",
        ],
        // Destructive / danger
        destructive: [
          "bg-[var(--danger)] text-white shadow-[var(--shadow-xs)]",
          "hover:opacity-90 active:opacity-100",
        ],
        // Success
        success: [
          "bg-[var(--success)] text-white shadow-[var(--shadow-xs)]",
          "hover:opacity-90",
        ],
        // Gold / premium accent
        premium: [
          "bg-gradient-to-r from-[var(--brand-gold)] to-[var(--brand-champagne)] text-[var(--brand-midnight)]",
          "shadow-[var(--shadow-xs)] hover:opacity-90 font-semibold",
        ],
        // Plain link
        link: [
          "text-[var(--primary)] underline-offset-4 hover:underline",
          "h-auto p-0 shadow-none",
        ],
      },
      size: {
        xs:        "h-8  px-3   text-xs     font-semibold rounded-[var(--radius-sm)]",
        sm:        "h-9  px-3.5 text-[13px] font-semibold",
        md:        "h-10 px-4   text-sm     font-semibold",
        lg:        "h-11 px-5   text-[15px] font-semibold",
        xl:        "h-12 px-6   text-base   font-bold",
        icon:      "h-10 w-10  p-0",
        "icon-sm": "h-9  w-9   p-0",
        "icon-lg": "h-11 w-11  p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      loading,
      leftIcon,
      rightIcon,
      fullWidth,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          buttonVariants({ variant, size }),
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        {loading ? (
          <svg
            className="h-4 w-4 animate-spin shrink-0"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : leftIcon ? (
          <span className="shrink-0">{leftIcon}</span>
        ) : null}
        {children}
        {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };
