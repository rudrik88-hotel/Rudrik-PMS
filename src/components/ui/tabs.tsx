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
          "flex items-center gap-1 bg-[var(--secondary)] p-1 rounded-[var(--radius-lg)]",
          className
        )}
        role="tablist"
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeKey === tab.key}
            disabled={tab.disabled}
            onClick={() => !tab.disabled && onChange(tab.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-[var(--radius-md)] font-medium transition-all duration-150",
              size === "sm" ? "text-[11.5px] px-2.5 py-1" : "text-[12.5px] px-3 py-1.5",
              activeKey === tab.key
                ? "bg-white text-[var(--foreground)] shadow-[var(--shadow-xs)]"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-white/50",
              tab.disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[10.5px] font-semibold leading-tight",
                  activeKey === tab.key
                    ? "bg-[var(--primary)] text-white"
                    : "bg-[var(--border)] text-[var(--foreground-muted)]"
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
      className={cn("flex items-center gap-0 border-b border-[var(--border)]", className)}
      role="tablist"
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          aria-selected={activeKey === tab.key}
          disabled={tab.disabled}
          onClick={() => !tab.disabled && onChange(tab.key)}
          className={cn(
            "relative flex items-center gap-1.5 font-medium transition-all duration-150 -mb-px",
            size === "sm"
              ? "text-[11.5px] px-3 py-2"
              : "text-[12.5px] px-4 py-2.5",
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
                "rounded-full px-1.5 text-[10.5px] font-semibold leading-tight",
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
      "inline-flex items-center justify-start rounded-xl bg-slate-100 p-1 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400 gap-1",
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
        "inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ring-offset-white transition-all focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        isActive
          ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-50 font-bold"
          : "hover:bg-slate-200/60 dark:hover:bg-slate-700/60 text-slate-600 dark:text-slate-400",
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
