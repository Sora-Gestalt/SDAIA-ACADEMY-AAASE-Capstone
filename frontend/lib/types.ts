// Thiqah AI — Type definitions mirroring the backend Pydantic models.

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type FindingStatus = "COMPLIANT" | "WARNING" | "NON_COMPLIANT";

export interface AuditFinding {
  clause: string;
  pdpl_article: string;
  status: FindingStatus;
  risk_level: RiskLevel;
  remediation: string;
}

export interface AuditResponse {
  overall_score: number;
  summary: string;
  findings: AuditFinding[];
}

export type AuditState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: AuditResponse }
  | { status: "error"; message: string };

// Risk/Status styling metadata
export const RISK_META: Record<
  RiskLevel,
  { label: string; color: string; bg: string; border: string; dot: string }
> = {
  CRITICAL: {
    label: "Critical",
    color: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/30",
    dot: "bg-red-500",
  },
  HIGH: {
    label: "High",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/30",
    dot: "bg-orange-500",
  },
  MEDIUM: {
    label: "Medium",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/30",
    dot: "bg-yellow-500",
  },
  LOW: {
    label: "Low",
    color: "text-green-400",
    bg: "bg-green-500/10",
    border: "border-green-500/30",
    dot: "bg-green-500",
  },
};

export const STATUS_META: Record<
  FindingStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  NON_COMPLIANT: {
    label: "Non-Compliant",
    color: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/30",
  },
  WARNING: {
    label: "Warning",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/30",
  },
  COMPLIANT: {
    label: "Compliant",
    color: "text-green-400",
    bg: "bg-green-500/10",
    border: "border-green-500/30",
  },
};
