"use client";

// ============================================================
// STAYHUB ALERT SOUND & CONNECTION CONTROLLER
// Compact widget for persistent topbar status & audio controls
// ============================================================

import * as React from "react";
import { Volume2, VolumeX, Bell, RefreshCw } from "lucide-react";
import { useOperationalAlerts } from "./operational-alert-provider";

export function AlertSoundController() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const {
    alerts,
    isBuzzing,
    connectionStatus,
    soundEnabled,
    audioUnlocked,
    setSoundEnabled,
    unlockAudio,
    setIsModalMinimized,
  } = useOperationalAlerts();

  if (!mounted) {
    return (
      <div className="relative flex items-center gap-2">
        <button
          disabled
          aria-hidden="true"
          title="Audible alerts MUTED (Click to enable)"
          className="p-2 rounded-xl transition border h-9.5 w-9.5 flex items-center justify-center bg-white/[0.04] text-slate-400 border-white/[0.08]"
        >
          <VolumeX className="w-4 h-4 text-slate-400" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex items-center gap-2">
      {/* 1. Connection Status Dot / Badge (Only when reconnecting) */}
      {connectionStatus === "RECONNECTING" && (
        <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#D4AF37]/15 text-[#E5C158] border border-[#D4AF37]/30 animate-pulse">
          <RefreshCw className="w-3 h-3 animate-spin text-[#E5C158]" />
          <span>Syncing Dispatch...</span>
        </span>
      )}

      {/* 2. Unacknowledged Alerts Count Button */}
      {alerts.length > 0 && (
        <button
          onClick={() => setIsModalMinimized(false)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-sm ${
            isBuzzing
              ? "bg-rose-600 hover:bg-rose-500 text-white animate-pulse shadow-md shadow-rose-950/50"
              : "bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#E5C158] border border-[#D4AF37]/40"
          }`}
          title="Click to view unacknowledged requests"
        >
          <Bell className="w-3.5 h-3.5" />
          <span>{alerts.length} Pending</span>
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
        </button>
      )}

      {/* 3. Audio Mute / Sound Settings Toggle */}
      <button
        onClick={() => {
          if (!audioUnlocked) {
            void unlockAudio();
          }
          setSoundEnabled(!soundEnabled);
        }}
        title={soundEnabled ? "Audible alerts ON (Click to mute)" : "Audible alerts MUTED (Click to enable)"}
        className={`p-2 rounded-xl transition border h-9.5 w-9.5 flex items-center justify-center ${
          soundEnabled
            ? "bg-white/[0.07] hover:bg-white/[0.14] text-emerald-400 border-white/[0.12] shadow-inner"
            : "bg-white/[0.04] text-slate-400 border-white/[0.08] hover:bg-white/[0.08]"
        }`}
      >
        {soundEnabled ? (
          <Volume2 className="w-4 h-4 text-emerald-400" />
        ) : (
          <VolumeX className="w-4 h-4 text-slate-400" />
        )}
      </button>
    </div>
  );
}
