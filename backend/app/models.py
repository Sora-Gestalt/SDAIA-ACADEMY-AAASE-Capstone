"""
Thiqah AI — Pydantic models (shared guardrail schemas).

Extracted into a dedicated module to avoid circular imports between
`app.main` (FastAPI) and `app.agents.graph` (deep agent).
"""

from enum import Enum
from typing import List

from pydantic import BaseModel, Field


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class FindingStatus(str, Enum):
    COMPLIANT = "COMPLIANT"
    WARNING = "WARNING"
    NON_COMPLIANT = "NON_COMPLIANT"


class AuditFinding(BaseModel):
    """Single PDPL compliance finding."""

    clause: str = Field(..., description="Referenced policy clause or section")
    pdpl_article: str = Field(..., description="Applicable PDPL article number")
    status: FindingStatus = Field(..., description="Compliance verdict")
    risk_level: RiskLevel = Field(..., description="Risk severity")
    remediation: str = Field(..., description="Recommended remediation steps")


class AuditResponse(BaseModel):
    """Structured audit report matching the strict PDPL output schema."""

    overall_score: int = Field(
        ..., ge=0, le=100, description="Aggregate compliance score 0-100"
    )
    summary: str = Field(..., description="Executive summary of findings")
    findings: List[AuditFinding] = Field(
        default_factory=list, description="List of individual findings"
    )


class AuditRequest(BaseModel):
    """Incoming audit request body."""

    document_text: str = Field(..., description="Raw policy / document text to audit")
