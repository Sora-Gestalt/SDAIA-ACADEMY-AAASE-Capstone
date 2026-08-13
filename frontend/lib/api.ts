// Thiqah AI — API client for communicating with the FastAPI backend.

import type { AuditResponse } from "./types";

// Browser calls the backend directly — no Next.js proxy (which times out
// on long-running agent requests). Override via NEXT_PUBLIC_API_URL for prod.
const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export class AuditAPIError extends Error {
  constructor(message: string, public statusCode?: number) {
    super(message);
    this.name = "AuditAPIError";
  }
}

/**
 * Submit document text for PDPL compliance audit.
 */
export async function auditDocument(
  documentText: string,
): Promise<AuditResponse> {
  const res = await fetch(`${API_BASE}/api/v1/audit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ document_text: documentText }),
  });

  if (!res.ok) {
    let detail = `Audit failed (${res.status})`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore parse error
    }
    throw new AuditAPIError(detail, res.status);
  }

  return res.json();
}

/**
 * Submit an uploaded file (text/PDF) for PDPL compliance audit.
 */
export async function auditFile(file: File): Promise<AuditResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/api/v1/audit/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let detail = `Upload audit failed (${res.status})`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore
    }
    throw new AuditAPIError(detail, res.status);
  }

  return res.json();
}
