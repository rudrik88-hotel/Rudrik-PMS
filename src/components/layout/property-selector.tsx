"use client";

import * as React from "react";
import { Building2, Check, ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/context";
import Link from "next/link";

interface PropertySelectorProps {
  variant?: "sidebar" | "topbar";
  collapsed?: boolean;
}

export function PropertySelector({
  variant = "sidebar",
  collapsed = false,
}: PropertySelectorProps) {
  const { currentProperty, properties, switchProperty } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Active property details
  const activeName = currentProperty?.property_name || "Primary Hotel";
  const activeLocation = currentProperty
    ? `${currentProperty.city}, ${currentProperty.state}`
    : "Hotel Property";
  const activeInitials = activeName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "SH";

  // Click outside to close
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Escape key
  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // TOPBAR VARIANT
  if (variant === "topbar") {
    return (
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label={`Selected property: ${activeName}`}
          className={cn(
            "flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-left bg-white/[0.07] hover:bg-white/[0.12] border border-[#E6CA8B]/25 shadow-inner transition-[background-color,border-color,transform] duration-120 active:scale-[0.98] cursor-pointer",
            isOpen && "bg-white/[0.14] ring-2 ring-[#E6CA8B]/30 border-[#E6CA8B]"
          )}
        >
          <div className="relative h-7 w-7 rounded-lg bg-gradient-to-br from-[#881326] to-[#A4243B] ring-1 ring-[#E6CA8B]/40 flex items-center justify-center text-white text-[10px] font-black shrink-0 shadow-sm shadow-red-950/40">
            {activeInitials}
            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#18080C]" />
          </div>
          <div className="hidden md:block max-w-[165px]">
            <p className="text-xs font-bold text-white truncate leading-tight">
              {activeName}
            </p>
            <p className="text-[10.5px] font-medium text-[#E6CA8B]/80 truncate leading-tight mt-0.5">
              {activeLocation}
            </p>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-[#E6CA8B] shrink-0 ml-0.5" />
        </button>

        {isOpen && (
          <div
            role="listbox"
            aria-label="Accessible properties"
            className="fixed left-3 right-3 top-[calc(var(--topbar-height)+0.5rem)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-72 rounded-2xl bg-[#18080C]/98 border border-[#E6CA8B]/25 shadow-2xl py-1.5 z-50 animate-scale-in backdrop-blur-md"
          >
            <div className="px-3 py-1.5 border-b border-white/[0.08] flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                My Properties ({properties.length || 1})
              </span>
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
            </div>

            <div className="max-h-60 overflow-y-auto py-1 divide-y divide-white/[0.04]">
              {properties.length === 0 ? (
                <div className="px-3 py-2 text-[12px] text-slate-300">
                  {activeName} ({activeLocation})
                </div>
              ) : (
                properties.map((prop) => {
                  const isSelected = prop.property_id === currentProperty?.property_id;
                  const initials = prop.property_name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <button
                      key={prop.property_id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={async () => {
                        setIsOpen(false);
                        await switchProperty(prop.property_id);
                      }}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08] transition-colors",
                        isSelected && "bg-[#881326]/30 text-white"
                      )}
                    >
                      <div className="h-7 w-7 rounded-lg bg-[#881326] flex items-center justify-center text-white text-[10px] font-bold shrink-0 ring-1 ring-[#E6CA8B]/40">
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-[13px] font-medium truncate", isSelected ? "text-[#E6CA8B] font-semibold" : "text-slate-200")}>
                          {prop.property_name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {prop.city}, {prop.state} · <span className="text-[#E6CA8B]/90 font-medium">{prop.role_name}</span>
                        </p>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-[#E6CA8B] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="pt-1 mt-1 border-t border-white/[0.08]">
              <Link
                href="/onboarding"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] font-medium text-red-400 hover:bg-white/[0.08] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Register Another Property</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SIDEBAR VARIANT - COLLAPSED
  if (collapsed) {
    return (
      <div className="relative flex justify-center py-2" ref={containerRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={`Current property: ${activeName}`}
          className="h-9 w-9 rounded-[var(--radius)] bg-red-600 flex items-center justify-center text-white text-[11px] font-bold transition-transform hover:scale-105"
          title={activeName}
        >
          {activeInitials}
        </button>

        {isOpen && (
          <div
            role="listbox"
            className="absolute left-full ml-3 bottom-0 w-72 rounded-[var(--radius-lg)] bg-[var(--sidebar-bg)] border border-[var(--sidebar-border)] shadow-[var(--shadow-xl)] py-1.5 z-50 text-white"
          >
            <div className="px-3 py-1.5 border-b border-[var(--sidebar-border)] flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--sidebar-text)] opacity-70">
                Switch Hotel Property
              </span>
              <Building2 className="h-3.5 w-3.5 text-[var(--sidebar-text)]" />
            </div>

            <div className="max-h-60 overflow-y-auto py-1">
              {properties.length === 0 ? (
                <div className="px-3 py-2 text-[12px] text-[var(--sidebar-text)]">
                  {activeName}
                </div>
              ) : (
                properties.map((prop) => {
                  const isSelected = prop.property_id === currentProperty?.property_id;
                  const initials = prop.property_name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <button
                      key={prop.property_id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={async () => {
                        setIsOpen(false);
                        await switchProperty(prop.property_id);
                      }}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--sidebar-item-hover)] transition-colors",
                        isSelected && "bg-[var(--sidebar-item-active-bg)]"
                      )}
                    >
                      <div className="h-7 w-7 rounded-[var(--radius-sm)] bg-red-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-medium text-white truncate">{prop.property_name}</p>
                        <p className="text-[11px] text-[var(--sidebar-text)] truncate">{prop.city} · {prop.role_name}</p>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-[var(--primary)] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="pt-1 mt-1 border-t border-[var(--sidebar-border)]">
              <Link
                href="/onboarding"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-medium text-red-300 hover:text-white transition-colors"
              >
                <Plus className="h-3 w-3" />
                <span>Add Property</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SIDEBAR VARIANT - EXPANDED
  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Switch hotel property"
        className={cn(
          "w-full flex items-center gap-2.5 bg-white/5 rounded-[var(--radius)] px-3 py-2.5 hover:bg-white/10 cursor-pointer transition-colors text-left",
          isOpen && "bg-white/10 ring-1 ring-white/20"
        )}
      >
        <div className="h-8 w-8 rounded-[var(--radius-sm)] bg-red-600 flex items-center justify-center shrink-0 text-white text-[11px] font-bold">
          {activeInitials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white text-[13px] font-semibold truncate leading-tight">
            {activeName}
          </p>
          <p className="text-[var(--sidebar-text)] text-[11px] truncate leading-tight mt-0.5">
            {activeLocation}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "text-[var(--sidebar-text)] shrink-0 h-4 w-4 transition-transform duration-200",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Available hotel properties"
          className="absolute left-0 bottom-full mb-2 w-full rounded-[var(--radius-lg)] bg-[var(--sidebar-bg)] border border-[var(--sidebar-border)] shadow-[var(--shadow-xl)] py-1.5 z-50 text-white animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <div className="px-3 py-1.5 border-b border-[var(--sidebar-border)] flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--sidebar-text)] opacity-70">
              Select Property ({properties.length || 1})
            </span>
            <Building2 className="h-3.5 w-3.5 text-[var(--sidebar-text)]" />
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {properties.length === 0 ? (
              <div className="px-3 py-2 text-[12px] text-[var(--sidebar-text)]">
                {activeName} ({activeLocation})
              </div>
            ) : (
              properties.map((prop) => {
                const isSelected = prop.property_id === currentProperty?.property_id;
                const initials = prop.property_name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <button
                    key={prop.property_id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={async () => {
                      setIsOpen(false);
                      await switchProperty(prop.property_id);
                    }}
                    className={cn(
                      "w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--sidebar-item-hover)] transition-colors",
                      isSelected && "bg-[var(--sidebar-item-active-bg)]"
                    )}
                  >
                    <div className="h-7 w-7 rounded-[var(--radius-sm)] bg-red-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-medium text-white truncate">{prop.property_name}</p>
                      <p className="text-[11px] text-[var(--sidebar-text)] truncate">{prop.city} · {prop.role_name}</p>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-[var(--primary)] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          <div className="pt-1 mt-1 border-t border-[var(--sidebar-border)]">
            <Link
              href="/onboarding"
              onClick={() => setIsOpen(false)}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-medium text-red-300 hover:text-white transition-colors"
            >
              <Plus className="h-3 w-3" />
              <span>Register Another Property</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
