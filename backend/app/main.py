"""
Thiqah AI (ثقة) — Saudi PDPL Autonomous Compliance Auditor.

FastAPI application with Pydantic guardrails, LangSmith tracing,
and a deepagents-powered audit engine.
"""

import os
from dotenv import load_dotenv

# ── MUST load .env BEFORE importing graph.py (which builds the LLM) ─────
load_dotenv()

import io
import logging

from fastapi import FastAPI, HTTPException, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.models import (
    AuditFinding,
    AuditResponse,
    AuditRequest,
    FindingStatus,
    RiskLevel,
)
from app.agents.graph import run_guarded_audit

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("thiqah")

# ---------------------------------------------------------------------------
# LangSmith Tracing (set before any LangChain imports happen elsewhere)
# ---------------------------------------------------------------------------
os.environ.setdefault("LANGCHAIN_TRACING_V2", "true")
os.environ.setdefault("LANGCHAIN_PROJECT", "Thiqah-AI-PDPL")
if os.getenv("LANGCHAIN_API_KEY"):
    logger.info("LangSmith tracing enabled — project: %s", os.getenv("LANGCHAIN_PROJECT"))
else:
    logger.warning("LANGCHAIN_API_KEY not set — LangSmith tracing disabled.")

# ---------------------------------------------------------------------------
# Startup validation
# ---------------------------------------------------------------------------
if not os.getenv("OPENROUTER_API_KEY"):
    logger.warning(
        "OPENROUTER_API_KEY is not set — the deep agent will fail on invocation. "
        "Set it in your .env file."
    )

# ---------------------------------------------------------------------------
# FastAPI App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Thiqah AI — PDPL Compliance Auditor",
    version="1.0.0",
    description="Saudi PDPL autonomous compliance audit engine powered by deepagents.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow all for dev / Vercel connectivity
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Input Guardrail
# ---------------------------------------------------------------------------

MIN_DOC_LENGTH = 50
MAX_DOC_LENGTH = 50_000


def validate_input_document(text: str) -> None:
    """Raise HTTPException when the input document fails guardrail checks.

    Checks:
      - Non-empty after stripping whitespace
      - Minimum length > 50 characters
      - Maximum length < 50,000 characters
    """
    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Document text must not be empty.")

    stripped = text.strip()
    length = len(stripped)

    if length < MIN_DOC_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Document text too short ({length} chars). "
                f"Minimum {MIN_DOC_LENGTH} characters required."
            ),
        )

    if length > MAX_DOC_LENGTH:
        raise HTTPException(
            status_code=413,
            detail=(
                f"Document text too long ({length} chars). "
                f"Maximum {MAX_DOC_LENGTH} characters allowed."
            ),
        )


# ---------------------------------------------------------------------------
# File / PDF text extraction
# ---------------------------------------------------------------------------

def extract_text_from_upload(filename: str, raw: bytes) -> str:
    """Extract plain text from an uploaded file.

    Supports:
      - PDF (.pdf) via PyMuPDF (fitz) if installed
      - Plain text / UTF-8 / Latin-1 fallback for everything else
    """
    lower = (filename or "").lower()

    if lower.endswith(".pdf"):
        try:
            import fitz  # PyMuPDF
        except ImportError:
            raise HTTPException(
                status_code=500,
                detail="PDF parsing requires PyMuPDF. Install with: pip install pymupdf",
            )
        try:
            doc = fitz.open(stream=io.BytesIO(raw), filetype="pdf")
            pages = [page.get_text() for page in doc]
            doc.close()
            text = "\n".join(pages).strip()
            if not text:
                raise HTTPException(
                    status_code=422,
                    detail="PDF contains no extractable text (it may be scanned/image-only).",
                )
            return text
        except HTTPException:
            raise
        except Exception as exc:
            logger.error("PDF parsing error: %s", exc)
            raise HTTPException(
                status_code=422,
                detail=f"Failed to parse PDF: {exc}",
            )

    # --- Plain text fallback ---
    for encoding in ("utf-8", "latin-1"):
        try:
            return raw.decode(encoding)
        except (UnicodeDecodeError, ValueError):
            continue

    raise HTTPException(
        status_code=400,
        detail="Unable to decode uploaded file. Please upload a PDF or UTF-8 text file.",
    )


# ---------------------------------------------------------------------------
# POST /api/v1/audit — JSON endpoint
# ---------------------------------------------------------------------------

@app.post("/api/v1/audit", response_model=AuditResponse)
async def audit_document(request: AuditRequest):
    """Accept a JSON body with `document_text` and return a PDPL audit report."""
    validate_input_document(request.document_text)

    logger.info(
        "Audit request received — document length: %d chars",
        len(request.document_text),
    )

    try:
        result = run_guarded_audit(request.document_text)
    except RuntimeError as exc:
        logger.error("Agent execution error: %s", exc)
        raise HTTPException(status_code=503, detail=str(exc))

    try:
        return AuditResponse(**result)
    except Exception as exc:
        logger.error("Output guardrail validation failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Agent output did not conform to the expected PDPL schema.",
        )


# ---------------------------------------------------------------------------
# POST /api/v1/audit/upload — PDF / text-file endpoint
# ---------------------------------------------------------------------------

@app.post("/api/v1/audit/upload", response_model=AuditResponse)
async def audit_file(file: UploadFile = File(...)):
    """Accept a file upload (PDF or text), extract text, and audit."""
    raw_bytes = await file.read()
    text = extract_text_from_upload(file.filename, raw_bytes)

    validate_input_document(text)

    logger.info(
        "Audit file upload received — filename: %s, length: %d chars",
        file.filename,
        len(text),
    )

    try:
        result = run_guarded_audit(text)
    except RuntimeError as exc:
        logger.error("Agent execution error: %s", exc)
        raise HTTPException(status_code=503, detail=str(exc))

    try:
        return AuditResponse(**result)
    except Exception as exc:
        logger.error("Output guardrail validation failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Agent output did not conform to the expected PDPL schema.",
        )


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "thiqah-ai",
        "openrouter_configured": bool(os.getenv("OPENROUTER_API_KEY")),
        "langsmith_enabled": bool(os.getenv("LANGCHAIN_API_KEY")),
    }
