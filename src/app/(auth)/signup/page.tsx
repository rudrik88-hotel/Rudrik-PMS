"use client";

import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function SignUpPage() {
  return (
    <div className="w-full rounded-3xl bg-[#200B10]/92 backdrop-blur-2xl border border-[#E6CA8B]/20 p-7 sm:p-9 shadow-[0_20px_50px_rgba(0,0,0,0.55)] text-center relative overflow-hidden animate-in fade-in">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#881326] via-[#E6CA8B] to-[#A4243B]" />

      <div className="h-14 w-14 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-[#E6CA8B] flex items-center justify-center mx-auto mb-4">
        <ShieldAlert className="h-7 w-7" />
      </div>

      <h1 className="text-xl font-black text-white tracking-tight">
        Administrator-Only Provisioning
      </h1>
      <p className="text-xs text-slate-300 mt-2.5 leading-relaxed max-w-sm mx-auto">
        Public hotel registration and in-app hotel creation are disabled. Platform Super Administrators and authorized managers provision user accounts directly for configured properties.
      </p>

      <div className="mt-7 pt-5 border-t border-white/[0.08]">
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#881326] via-[#A4243B] to-[#6E0F1E] text-white text-xs font-bold border border-[#E6CA8B]/25 hover:from-[#A4243B] hover:to-[#881326] transition-all"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to Sign In</span>
        </Link>
      </div>
    </div>
  );
}
