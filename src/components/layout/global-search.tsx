"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CornerDownLeft,
  Search,
  X,
  CalendarPlus,
  FileText,
  CreditCard,
  Utensils,
  Layers,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  navigationConfig,
  getFilteredNavigation,
  NAV_COLOR_TONES,
  type NavColorTone,
} from "@/config/navigation";
import { useAuth } from "@/lib/auth/context";
import { prefetchRouteData } from "@/lib/cache/route-loaders";

interface SearchEntry {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  href: string;
  icon: LucideIcon;
  tone: NavColorTone;
}

const EXTRA_SHORTCUTS: SearchEntry[] = [
  {
    id: "new-booking",
    category: "Quick Action",
    title: "Create New Booking",
    subtitle: "Reserve a room or check in a walk-in guest",
    href: "/bookings/new",
    icon: CalendarPlus,
    tone: "gold",
  },
  {
    id: "folios",
    category: "Billing",
    title: "Guest Folios",
    subtitle: "Open & settled guest stay accounts",
    href: "/billing/folios",
    icon: Layers,
    tone: "emerald",
  },
  {
    id: "invoices",
    category: "Billing",
    title: "GST & Tax Invoices",
    subtitle: "Finalized tax invoices & downloads",
    href: "/billing/invoices",
    icon: FileText,
    tone: "amber",
  },
  {
    id: "payments",
    category: "Billing",
    title: "Payments Ledger",
    subtitle: "UPI, Cash, Card & Bank receipts",
    href: "/billing/payments",
    icon: CreditCard,
    tone: "sky",
  },
  {
    id: "dining-tables",
    category: "Restaurant",
    title: "Dining Tables & Floor Plan",
    subtitle: "View restaurant seating & occupied tables",
    href: "/restaurant/tables",
    icon: Utensils,
    tone: "rose",
  },
  {
    id: "dining-orders",
    category: "Restaurant",
    title: "Restaurant Orders Ledger",
    subtitle: "Live & past POS and room service orders",
    href: "/restaurant/orders",
    icon: Utensils,
    tone: "rose",
  },
];

export function GlobalSearch() {
  const router = useRouter();
  const { hasPermission, currentRole, currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const [query, setQuery] = React.useState("");
  const [isOpen, setIsOpen] = React.useState(false);
  const [mobileModalOpen, setMobileModalOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const mobileInputRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const searchableEntries = React.useMemo<SearchEntry[]>(() => {
    const groups = getFilteredNavigation(navigationConfig, hasPermission, currentRole, authLoading);
    const navEntries: SearchEntry[] = groups.flatMap((group) =>
      group.items.map((item) => ({
        id: `nav-${item.href}`,
        category: group.label,
        title: item.label,
        subtitle: item.description,
        href: item.href,
        icon: item.icon,
        tone: item.tone,
      }))
    );

    const allowedHrefs = new Set(navEntries.map((e) => e.href));
    const filteredShortcuts = EXTRA_SHORTCUTS.filter((s) => {
      if (s.href.startsWith("/bookings")) return allowedHrefs.has("/bookings");
      if (s.href.startsWith("/billing")) return allowedHrefs.has("/billing");
      if (s.href.startsWith("/restaurant")) return allowedHrefs.has("/pos");
      return true;
    });

    return [...navEntries, ...filteredShortcuts];
  }, [hasPermission, currentRole, authLoading]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return searchableEntries.slice(0, 8);
    }
    return searchableEntries.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [searchableEntries, query]);

  const navigateTo = React.useCallback(
    (href: string) => {
      setIsOpen(false);
      setMobileModalOpen(false);
      setQuery("");
      void prefetchRouteData(href, activePropertyId);
      router.push(href);
    },
    [router, activePropertyId]
  );

  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.innerWidth < 640) {
          setMobileModalOpen(true);
        } else {
          inputRef.current?.focus();
          setIsOpen(true);
        }
      }
      if (event.key === "Escape") {
        if (isOpen) {
          setIsOpen(false);
          inputRef.current?.blur();
        }
        if (mobileModalOpen) {
          setMobileModalOpen(false);
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, mobileModalOpen]);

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

  React.useEffect(() => {
    if (mobileModalOpen) {
      setTimeout(() => mobileInputRef.current?.focus(), 100);
    }
  }, [mobileModalOpen]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && filtered.length > 0) {
      e.preventDefault();
      navigateTo(filtered[0].href);
    }
  };

  return (
    <>
      <div className="sm:hidden flex items-center">
        <button
          type="button"
          onClick={() => setMobileModalOpen(true)}
          className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.10] text-[#E6CA8B] hover:text-white transition-all h-9 w-9 flex items-center justify-center shrink-0"
          aria-label="Open quick page jump"
        >
          <Search className="h-4 w-4" />
        </button>
      </div>

      <div className="relative w-full max-w-sm sm:max-w-md hidden sm:block" ref={containerRef}>
        <div className="relative flex items-center group">
          <Search className="h-4 w-4 text-[#A99498] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors group-focus-within:text-[#E6CA8B]" />

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to any page or action..."
            role="combobox"
            aria-controls="global-search-listbox"
            className="w-full pl-10 pr-14 text-xs sm:text-[13px] font-medium bg-white/[0.05] hover:bg-white/[0.08] focus:bg-[#1B090E] border border-white/[0.10] focus:border-[#E6CA8B]/50 focus:ring-2 focus:ring-[#E6CA8B]/15 text-slate-100 placeholder:text-[#9D878C] rounded-xl h-9.5 transition-all outline-none"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            aria-label="Quick page & action search"
          />

          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {query.trim().length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.10] transition-colors cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex text-[10px] font-semibold text-[#C7B6B9] bg-white/[0.07] border border-white/[0.12] px-1.5 py-0.5 rounded-md pointer-events-none">
                ⌘K
              </kbd>
            )}
          </div>
        </div>

        {isOpen && (
          <div
            id="global-search-listbox"
            role="listbox"
            aria-label="Search suggestions"
            className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#18080C] border border-[#E6CA8B]/20 shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150 overflow-hidden backdrop-blur-2xl"
          >
            <div className="px-3.5 py-1.5 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#9D878C] border-b border-white/[0.07]">
              <span>{query.trim() ? "Matching Pages & Actions" : "Quick Jump"}</span>
              <span className="text-[11px] font-normal lowercase text-[#E6CA8B]/80">
                instant switch
              </span>
            </div>

            <div className="py-1 max-h-[340px] overflow-y-auto divide-y divide-white/[0.04]">
              {filtered.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-slate-400">
                  No pages or actions match &ldquo;{query}&rdquo;
                </div>
              ) : (
                filtered.map((item) => {
                  const Icon = item.icon;
                  const tone = NAV_COLOR_TONES[item.tone];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onMouseEnter={() => {
                        router.prefetch(item.href);
                        void prefetchRouteData(item.href, activePropertyId);
                      }}
                      onClick={() => navigateTo(item.href)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-white/[0.06] cursor-pointer transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            "h-8 w-8 rounded-lg flex items-center justify-center shrink-0",
                            tone.iconBox
                          )}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.85} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-white truncate leading-tight">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#A99498] truncate leading-tight mt-0.5">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white/[0.06] text-[#C7B6B9]">
                          {item.category}
                        </span>
                        <CornerDownLeft className="h-3 w-3 text-[#8F787D]" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-3.5 py-2 border-t border-white/[0.07] bg-black/25 flex items-center justify-between text-[11px] text-[#9D878C]">
              <span>
                Press <kbd className="font-semibold text-white">ESC</kbd> to dismiss
              </span>
              <span>
                <kbd className="font-semibold text-white">↵</kbd> to open top result
              </span>
            </div>
          </div>
        )}
      </div>

      {mobileModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#18080C]/95 backdrop-blur-xl flex flex-col p-4 animate-in fade-in duration-150 sm:hidden">
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1 group">
              <Search className="h-4 w-4 text-[#E6CA8B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to any page or action..."
                className="w-full pl-10 pr-4 text-sm font-medium bg-white/[0.07] border border-white/[0.12] focus:border-[#E6CA8B]/60 text-white placeholder:text-[#9D878C] rounded-xl h-11 outline-none"
                aria-label="Mobile quick page search"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileModalOpen(false);
                setQuery("");
              }}
              className="p-2.5 rounded-xl bg-white/[0.06] text-slate-300 hover:text-white border border-white/[0.10] shrink-0"
              aria-label="Close search"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto rounded-2xl bg-[#18080C] border border-white/[0.10] p-2 divide-y divide-white/[0.05]">
            <div className="px-3 py-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#9D878C]">
              <span>{query.trim() ? "Matching Pages" : "Quick Jump"}</span>
            </div>

            {filtered.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                No pages match &ldquo;{query}&rdquo;
              </div>
            ) : (
              filtered.map((item) => {
                const Icon = item.icon;
                const tone = NAV_COLOR_TONES[item.tone];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.href)}
                    className="w-full flex items-center justify-between p-3 hover:bg-white/[0.06] rounded-xl cursor-pointer transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          "h-8.5 w-8.5 rounded-lg flex items-center justify-center shrink-0",
                          tone.iconBox
                        )}
                      >
                        <Icon className="h-4 w-4" strokeWidth={1.85} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#A99498] truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white/[0.06] text-[#C7B6B9] shrink-0 ml-2">
                      {item.category}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
}
