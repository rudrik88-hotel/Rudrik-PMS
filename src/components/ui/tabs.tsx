"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  count?: number;
  disabled?: boolean;
}

interface ClassicTabsProps {
  tabs: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  className?: string;
  variant?: "underline" | "pill";
  size?: "sm" | "md";
}

interface CompoundTabsProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultValue?: string;
  value?: string;
  onValueChange?: (val: string) => void;
  children?: React.ReactNode;
}

const TabsContext = React.createContext<{
  activeTab: string;
  setActiveTab: (val: string) => void;
}>({
  activeTab: "",
  setActiveTab: () => {},
});

const ClassicTabs = ({
  tabs,
  activeKey,
  onChange,
  className,
  variant = "underline",
  size = "md",
}: ClassicTabsProps) => {
  if (variant === "pill") {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5 bg-[var(--secondary)] border border-[var(--border)] p-1.5 rounded-xl",
          className
        )}
        role="tablist"
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={activeKey === tab.key}
            disabled={tab.disabled}
            onClick={() => !tab.disabled && onChange(tab.key)}
            className={cn(
              "flex items-center gap-2 rounded-lg font-semibold transition-[background-color,color,box-shadow,transform] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] cursor-pointer",
              size === "sm" ? "text-[12.5px] px-3.5 py-2" : "text-[13.5px] px-4 py-2.5 min-h-[42px]",
              activeKey === tab.key
                ? "bg-[var(--primary)] text-white shadow-sm"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)]",
              tab.disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-bold leading-tight",
                  activeKey === tab.key
                    ? "bg-white/20 text-white"
                    : "bg-[var(--border)] text-[var(--foreground)]"
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  }

  // underline variant
  return (
    <div
      className={cn("flex items-center gap-1 border-b border-[var(--border)] overflow-x-auto", className)}
      role="tablist"
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          type="button"
          aria-selected={activeKey === tab.key}
          disabled={tab.disabled}
          onClick={() => !tab.disabled && onChange(tab.key)}
          className={cn(
            "relative flex items-center gap-2 font-semibold transition-[color,border-color,transform] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] -mb-px cursor-pointer whitespace-nowrap",
            size === "sm"
              ? "text-[12.5px] px-3.5 py-2.5"
              : "text-[13.5px] px-4 py-3",
            activeKey === tab.key
              ? "text-[var(--primary)] border-b-2 border-[var(--primary)]"
              : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] border-b-2 border-transparent",
            tab.disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          {tab.icon && <span className="shrink-0">{tab.icon}</span>}
          {tab.label}
          {tab.count !== undefined && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-bold leading-tight",
                activeKey === tab.key
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "bg-[var(--secondary)] text-[var(--foreground-muted)]"
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};

export const Tabs = (props: (ClassicTabsProps | CompoundTabsProps) & { [key: string]: unknown }) => {
  const [internalTab, setInternalTab] = React.useState<string>(
    ("defaultValue" in props && typeof props.defaultValue === "string" ? props.defaultValue : "") ||
    ("value" in props && typeof props.value === "string" ? props.value : "")
  );

  if ("tabs" in props && Array.isArray(props.tabs)) {
    return <ClassicTabs {...(props as ClassicTabsProps)} />;
  }

  const compoundProps = props as CompoundTabsProps;
  const activeTab = compoundProps.value !== undefined ? compoundProps.value : internalTab;
  const setActiveTab = (val: string) => {
    setInternalTab(val);
    if (compoundProps.onValueChange) {
      compoundProps.onValueChange(val);
    }
  };

  return (
    <TabsContext.Provider value={{ activeTab, setActiveTab }}>
      <div className={compoundProps.className} {...compoundProps}>
        {compoundProps.children}
      </div>
    </TabsContext.Provider>
  );
};

export const TabsList = ({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    role="tablist"
    className={cn(
      "inline-flex flex-wrap items-center justify-start rounded-xl bg-[var(--secondary)] border border-[var(--border)] p-1.5 text-[var(--foreground-muted)] gap-1.5",
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export const TabsTrigger = ({
  value,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) => {
  const { activeTab, setActiveTab } = React.useContext(TabsContext);
  const isActive = activeTab === value;

  return (
    <button
      role="tab"
      type="button"
      aria-selected={isActive}
      onClick={() => setActiveTab(value)}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 min-h-[40px] text-[13.5px] font-semibold transition-[background-color,color,box-shadow,transform] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        isActive
          ? "bg-[var(--primary)] text-white shadow-sm font-bold"
          : "hover:bg-[var(--surface-hover)] text-[var(--foreground-muted)] hover:text-[var(--foreground)]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const TabsContent = ({
  value,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { value: string }) => {
  const { activeTab } = React.useContext(TabsContext);
  if (activeTab !== value) return null;

  return (
    <div
      role="tabpanel"
      className={cn(
        "mt-2 ring-offset-white focus-visible:outline-none focus-visible:ring-2",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export type { TabItem, ClassicTabsProps as TabsProps };
