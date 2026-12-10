"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Plus,
  LogIn,
  LogOut,
  UserPlus,
  BedDouble,
  ChevronDown,
  Sparkles,
} from "lucide-react";

export function DashboardQuickActions() {
  const [isOpen, setIsOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative inline-flex items-center gap-2" ref={menuRef}>
      {/* Primary Action — Royal Garnet Claret + Champagne Border */}
      <Link href="/bookings/new">
        <Button
          size="lg"
          className="h-11 px-5 rounded-xl font-bold text-white bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] shadow-lg shadow-red-950/40 border border-[#E6CA8B]/40 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus className="h-5 w-5 mr-1.5 text-[#E6CA8B]" />
          <span>Book a Room</span>
        </Button>
      </Link>

      {/* Quick Actions Dropdown — Refined Glass */}
      <Button
        variant="ghost"
        size="lg"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="h-11 px-4 rounded-xl text-white/95 bg-white/10 hover:bg-white/15 hover:text-white border border-white/20 backdrop-blur-sm transition-[background-color,border-color,color,transform] duration-120 active:scale-[0.98] shadow-sm"
      >
        <span>More Actions</span>
        <ChevronDown className={`h-4 w-4 ml-1 text-white/70 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${isOpen ? "rotate-180" : ""}`} />
      </Button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#2C0E16]/96 backdrop-blur-md border border-white/15 shadow-2xl py-2 z-50 animate-scale-in"
          style={{
            boxShadow: "0 20px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(214,168,90,0.2)",
          }}
        >
          <div className="px-3.5 py-1.5 text-[10px] font-bold text-[#E6CA8B] uppercase tracking-[0.14em] flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#D4AF37]" />
            <span>Concierge Operations</span>
          </div>

          <Link
            href="/front-desk"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/10 transition-colors"
          >
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <LogIn className="h-3.5 w-3.5" />
            </div>
            <span>Check In Guest</span>
          </Link>

          <Link
            href="/front-desk"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/10 transition-colors"
          >
            <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <LogOut className="h-3.5 w-3.5" />
            </div>
            <span>Check Out Guest</span>
          </Link>

          <div className="my-1.5 border-t border-white/10" />

          <Link
            href="/guests"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/10 transition-colors"
          >
            <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center border border-emerald-500/30">
              <UserPlus className="h-3.5 w-3.5" />
            </div>
            <span>Add New Guest</span>
          </Link>

          <Link
            href="/rooms"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/10 transition-colors"
          >
            <div className="w-7 h-7 rounded-lg bg-red-500/20 text-red-400 flex items-center justify-center border border-red-500/30">
              <BedDouble className="h-3.5 w-3.5" />
            </div>
            <span>View Rooms &amp; Inventory</span>
          </Link>
        </div>
      )}
    </div>
  );
}
