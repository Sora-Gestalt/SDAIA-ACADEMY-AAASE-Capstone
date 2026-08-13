"use client";

export default function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Scorecard skeleton */}
      <div className="glass-card rounded-2xl p-6">
        <div className="mb-6 flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-white/10"></div>
            <div className="h-3 w-24 rounded bg-white/5"></div>
          </div>
          <div className="h-6 w-20 rounded-full bg-white/10"></div>
        </div>
        <div className="flex items-center gap-8">
          <div className="h-44 w-44 rounded-full bg-white/5"></div>
          <div className="flex-1 space-y-3">
            <div className="h-12 rounded-xl bg-white/5"></div>
            <div className="h-12 rounded-xl bg-white/5"></div>
            <div className="h-12 rounded-xl bg-white/5"></div>
          </div>
        </div>
        <div className="mt-6 space-y-2">
          <div className="h-3 w-24 rounded bg-white/5"></div>
          <div className="h-3 w-full rounded bg-white/5"></div>
          <div className="h-3 w-4/5 rounded bg-white/5"></div>
        </div>
      </div>

      {/* Findings skeleton */}
      <div className="space-y-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-16 rounded-xl border border-white/5 bg-white/[0.02]"
          ></div>
        ))}
      </div>
    </div>
  );
}
