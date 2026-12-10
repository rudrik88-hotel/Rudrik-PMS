"use client";

import * as React from "react";
import Link from "next/link";
import {
  User,
  Settings,
  Shield,
  LogOut,
  ChevronDown,
  Building,
  Moon,
  Sun,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/context";
import { useTheme } from "@/components/theme/theme-provider";

interface ProfileMenuProps {
  className?: string;
}

export function ProfileMenu({ className }: ProfileMenuProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { user, profile, currentProperty, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const userName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Hotel User";
  const userEmail = user?.email || profile?.email || "";
  const userRole = currentProperty?.role_name || (user ? "Hotel Owner" : "Guest");
  const hotelName = currentProperty?.property_name || "Rudrik Hotel PMS";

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

  return (
    <div className={cn("relative", className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="User profile menu"
        className={cn(
          "flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-white/[0.12] transition-all duration-150 text-left border border-[#E6CA8B]/20 bg-white/[0.07] shadow-inner cursor-pointer",
          isOpen && "bg-white/[0.14] ring-2 ring-[#E6CA8B]/30 border-[#E6CA8B]"
        )}
      >
        <Avatar
          name={userName}
          src={profile?.avatar_url || undefined}
          size="sm"
        />
        <div className="text-left hidden sm:block">
          <p className="text-xs font-bold text-white leading-tight">
            {userName}
          </p>
          <p className="text-[10.5px] font-semibold text-[#E6CA8B]/85 leading-tight mt-0.5">
            {userRole}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "text-[#E6CA8B] transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hidden sm:block h-3.5 w-3.5 ml-0.5",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="User account actions"
          className="absolute right-0 mt-2 w-[min(calc(100vw-1.5rem),16rem)] rounded-2xl bg-[#18080C]/98 border border-[#E6CA8B]/20 shadow-2xl py-1.5 z-50 animate-scale-in backdrop-blur-md"
        >
          {/* User Details */}
          <div className="px-4 py-3 border-b border-white/[0.08]">
            <p className="text-[13px] font-semibold text-slate-100 truncate">
              {userName}
            </p>
            <p className="text-[12px] text-slate-400 truncate">
              {userEmail}
            </p>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] font-medium text-[#E6CA8B] bg-[#881326]/30 border border-[#E6CA8B]/25 px-2.5 py-1 rounded-lg">
              <Building className="h-3 w-3 shrink-0" />
              <span className="truncate">{hotelName}</span>
            </div>
          </div>

          {/* Links */}
          <div className="py-1">
            <Link
              href="/staff/my-work"
              onClick={() => setIsOpen(false)}
              role="menuitem"
              className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-slate-200 hover:bg-white/[0.08] hover:text-white transition-colors"
            >
              <Shield className="h-4 w-4 text-[#E6CA8B]" />
              <span>My Operational Work</span>
            </Link>
            <Link
              href="/staff/profile"
              onClick={() => setIsOpen(false)}
              role="menuitem"
              className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-slate-200 hover:bg-white/[0.08] hover:text-white transition-colors"
            >
              <User className="h-4 w-4 text-slate-400" />
              <span>My Profile</span>
            </Link>
            {(currentProperty?.role_code === "SUPER_ADMIN" ||
              currentProperty?.role_code === "HOTEL_OWNER" ||
              currentProperty?.role_code === "GENERAL_MANAGER") && (
              <>
                <Link
                  href="/settings"
                  onClick={() => setIsOpen(false)}
                  role="menuitem"
                  className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-slate-200 hover:bg-white/[0.08] hover:text-white transition-colors"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>Hotel Settings</span>
                </Link>
                <Link
                  href="/staff"
                  onClick={() => setIsOpen(false)}
                  role="menuitem"
                  className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-slate-200 hover:bg-white/[0.08] hover:text-white transition-colors"
                >
                  <Shield className="h-4 w-4 text-slate-400" />
                  <span>Roles & Permissions</span>
                </Link>
              </>
            )}
          </div>

          {/* Appearance Toggle */}
          <div className="border-t border-white/[0.08] py-1 mt-1">
            <button
              type="button"
              role="menuitem"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between gap-2.5 px-4 py-2 text-[13px] text-slate-200 hover:bg-white/[0.08] hover:text-white transition-colors text-left"
            >
              <span className="flex items-center gap-2.5">
                {isDark ? (
                  <Sun className="h-4 w-4 text-[#E6CA8B]" />
                ) : (
                  <Moon className="h-4 w-4 text-[#E6CA8B]" />
                )}
                <span>{isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#881326]/40 text-[#F3E7CC]">
                {isDark ? "Dark" : "Light"}
              </span>
            </button>
          </div>

          {/* Sign Out */}
          <div className="border-t border-white/[0.08] pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setIsOpen(false);
                await signOut();
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-[13px] text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors text-left"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
