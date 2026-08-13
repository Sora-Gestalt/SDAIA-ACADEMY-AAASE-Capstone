"use client";

import { useState } from "react";
import {
  ChevronDown,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import clsx from "clsx";
import type { AuditFinding } from "@/lib/types";
import { RISK_META, STATUS_META } from "@/lib/types";

interface FindingsListProps {
  findings: AuditFinding[];
}

function StatusIcon({ status }: { status: AuditFinding["status"] }) {
  switch (status) {
    case "COMPLIANT":
      return <CheckCircle2 className="h-4 w-4 text-green-400" />;
    case "WARNING":
      return <AlertTriangle className="h-4 w-4 text-yellow-400" />;
    case "NON_COMPLIANT":
      return <XCircle className="h-4 w-4 text-red-400" />;
  }
}

function FindingCard({ finding, index }: { finding: AuditFinding; index: number }) {
  const [expanded, setExpanded] = useState(index < 3); // expand first 3 by default
  const risk = RISK_META[finding.risk_level];
  const status = STATUS_META[finding.status];

  return (
    <div
      className={clsx(
        "overflow-hidden rounded-xl border transition-all duration-200",
        expanded ? "border-brand-800/30 bg-brand-900/10" : "border-brand-900/15 bg-white/[0.02] hover:border-brand-700/25",
      )}
      style={{
        animation: `fade-in 0.3s ease-out ${index * 60}ms both`,
      }}
    >
      {/* Collapsed Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
      >
        <StatusIcon status={finding.status} />

        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-medium text-white/80">
            {finding.clause}
          </p>
          <p className="text-xs text-white/30">{finding.pdpl_article}</p>
        </div>

        {/* Risk Badge */}
        <span
          className={clsx(
            "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
            risk.bg,
            risk.border,
            risk.color,
          )}
        >
          <span className={clsx("h-1.5 w-1.5 rounded-full", risk.dot)} />
          {risk.label}
        </span>

        {/* Status Badge */}
        <span
          className={clsx(
            "hidden rounded-full border px-2.5 py-0.5 text-xs font-medium sm:block",
            status.bg,
            status.border,
            status.color,
          )}
        >
          {status.label}
        </span>

        <ChevronDown
          className={clsx(
            "h-4 w-4 flex-shrink-0 text-white/30 transition-transform duration-200",
            expanded && "rotate-180",
          )}
        />
      </button>

      {/* Expanded Content */}
      {expanded && (
        <div className="border-t border-white/5 px-4 py-4">
          {/* Remediation */}
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-2">
              <Lightbulb className="h-3.5 w-3.5 text-brand-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-300">
                Remediation
              </span>
            </div>
            <p className="text-sm leading-relaxed text-white/60">
              {finding.remediation}
            </p>
          </div>

          {/* PDPL Article Reference */}
          <div className="flex items-start gap-2 rounded-lg bg-white/[0.02] px-3 py-2">
            <BookOpen className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-white/30" />
            <div>
              <span className="text-xs font-medium text-white/40">
                Reference:{" "}
              </span>
              <span className="text-xs text-white/50">{finding.pdpl_article}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FindingsList({ findings }: FindingsListProps) {
  if (findings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/8 bg-white/[0.02] px-6 py-16 text-center">
        <CheckCircle2 className="mb-3 h-10 w-10 text-green-400/50" />
        <p className="text-sm font-medium text-white/50">No findings reported</p>
        <p className="mt-1 text-xs text-white/30">
          The agent did not identify any PDPL compliance issues.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {findings.map((finding, i) => (
        <FindingCard key={i} finding={finding} index={i} />
      ))}
    </div>
  );
}
