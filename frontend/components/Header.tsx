"use client";

import { BadgeCheck } from "lucide-react";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-brand-900/30 bg-[#0a1410]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-900/40 ring-1 ring-gold-500/20">
            <BadgeCheck className="h-6 w-6 text-white" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight text-white">
              Thiqah AI{" "}
              <span className="text-brand-400 font-normal">ثقة</span>
            </h1>
            <p className="text-xs text-brand-200/40">
              Autonomous Data Protection Auditor
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
