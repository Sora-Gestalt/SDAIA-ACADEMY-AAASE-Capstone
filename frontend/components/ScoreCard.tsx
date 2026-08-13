"use client";

import { useEffect, useState } from "react";
import {
  BadgeCheck,
  AlertTriangle,
  ShieldX,
} from "lucide-react";
import clsx from "clsx";
import type { AuditResponse } from "@/lib/types";

interface ScoreCardProps {
  data: AuditResponse;
}

function getScoreTier(score: number) {
  if (score >= 80)
    return {
      label: "Compliant",
      icon: BadgeCheck,
      color: "text-brand-400",
      ring: "stroke-brand-500",
      glow: "shadow-brand-900/20",
      bg: "from-brand-500/10 to-transparent",
    };
  if (score >= 50)
    return {
      label: "Warning",
      icon: AlertTriangle,
      color: "text-gold-400",
      ring: "stroke-gold-500",
      glow: "shadow-gold-900/20",
      bg: "from-gold-500/10 to-transparent",
    };
  return {
    label: "Critical",
    icon: ShieldX,
    color: "text-red-400",
    ring: "stroke-red-500",
    glow: "shadow-red-500/20",
    bg: "from-red-500/10 to-transparent",
  };
}

export default function ScoreCard({ data }: ScoreCardProps) {
  const [animatedScore, setAnimatedScore] = useState(0);
  const tier = getScoreTier(data.overall_score);
  const Icon = tier.icon;

  // Animate the score counter + ring
  useEffect(() => {
    const duration = 1200;
    const steps = 60;
    const increment = data.overall_score / steps;
    let current = 0;
    const interval = setInterval(() => {
      current += increment;
      if (current >= data.overall_score) {
        setAnimatedScore(data.overall_score);
        clearInterval(interval);
      } else {
        setAnimatedScore(Math.round(current));
      }
    }, duration / steps);
    return () => clearInterval(interval);
  }, [data.overall_score]);

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedScore / 100) * circumference;

  // Finding breakdown
  const counts = data.findings.reduce(
    (acc, f) => {
      acc[f.status] = (acc[f.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const compliant = counts.COMPLIANT || 0;
  const warning = counts.WARNING || 0;
  const nonCompliant = counts.NON_COMPLIANT || 0;

  return (
    <div
      className={clsx(
        "glass-card relative overflow-hidden rounded-2xl bg-gradient-to-br p-6 shadow-xl",
        tier.bg,
        tier.glow,
      )}
    >
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium text-white/50">
            Compliance Scorecard
          </h2>
          <p className="text-xs text-white/30">
            Based on {data.findings.length} findings
          </p>
        </div>
        <div
          className={clsx(
            "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
            tier.color,
            "border-current/20 bg-current/5",
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {tier.label}
        </div>
      </div>

      {/* Score Ring */}
      <div className="flex items-center gap-8">
        <div className="relative flex h-44 w-44 flex-shrink-0 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 160 160">
            {/* Background ring */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              className="stroke-white/5"
              strokeWidth="10"
              fill="none"
            />
            {/* Progress ring */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              className={clsx(tier.ring, "transition-all duration-1000 ease-out")}
              strokeWidth="10"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className={clsx("text-5xl font-bold", tier.color)}>
              {animatedScore}
            </span>
            <span className="text-xs font-medium text-white/30">/ 100</span>
          </div>
        </div>

        {/* Breakdown */}
        <div className="flex-1 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-brand-700/20 bg-brand-900/10 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-brand-400" />
              <span className="text-sm text-white/70">Compliant</span>
            </div>
            <span className="text-lg font-bold text-brand-400">{compliant}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-gold-600/20 bg-gold-900/10 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-gold-400" />
              <span className="text-sm text-white/70">Warnings</span>
            </div>
            <span className="text-lg font-bold text-gold-400">{warning}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <ShieldX className="h-4 w-4 text-red-400" />
              <span className="text-sm text-white/70">Non-Compliant</span>
            </div>
            <span className="text-lg font-bold text-red-400">{nonCompliant}</span>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-6 border-t border-brand-900/15 pt-4">
        <p className="text-xs font-medium uppercase tracking-wider text-white/30">
          Executive Summary
        </p>
        <p className="mt-2 text-sm leading-relaxed text-white/60">
          {data.summary}
        </p>
      </div>
    </div>
  );
}
