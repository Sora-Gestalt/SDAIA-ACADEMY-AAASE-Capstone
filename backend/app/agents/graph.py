"""
Thiqah AI — ReAct Agent graph with PDPL tooling and output guardrails.

Uses LangGraph's `create_react_agent` (only our tool — no filesystem/shell
bloat) powered by Gemini 2.5 Flash Lite via OpenRouter for maximum speed.
"""

import os
from dotenv import load_dotenv

# ── MUST load .env BEFORE any langchain/openai imports ──────────────────
load_dotenv()

import json
import logging

from langchain_openai import ChatOpenAI
from langchain_core.tools import tool
from langgraph.prebuilt import create_react_agent

from app.models import AuditResponse

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logger = logging.getLogger("thiqah.agent")

# ---------------------------------------------------------------------------
# LangSmith Tracing
# ---------------------------------------------------------------------------
os.environ.setdefault("LANGCHAIN_TRACING_V2", "true")
os.environ.setdefault("LANGCHAIN_PROJECT", "Thiqah-AI-PDPL")

# ---------------------------------------------------------------------------
# LLM — Gemini 2.5 Flash via OpenRouter (fast + capable tool use)
# ---------------------------------------------------------------------------
llm = ChatOpenAI(
    model="google/gemini-2.5-flash",
    api_key=os.getenv("OPENROUTER_API_KEY", ""),
    base_url="https://openrouter.ai/api/v1",
    temperature=0.1,
)

# ---------------------------------------------------------------------------
# PDPL Knowledge-Base Tool
# ---------------------------------------------------------------------------

PDPL_KB = {
    "Article 1": "Definitions: Defines personal data, sensitive personal data, controller, processor, and data subject under Saudi law.",
    "Article 2": "Scope: This Law applies to the processing of personal data within the Kingdom and to data processed outside if it relates to data subjects in the Kingdom.",
    "Article 3": "Exemptions: Personal data processed for personal or household activities, official government security purposes, and publicly available data are exempt with conditions.",
    "Article 4": "Data Subject Rights: Right to access, update, correct, and request destruction of personal data. The controller must respond within a reasonable timeframe.",
    "Article 5": "Consent Mandate: Explicit, informed prior consent required before collecting or processing personal data. Consent must be freely given, specific, and revocable.",
    "Article 6": "Lawful Basis: Processing must be based on consent, contractual necessity, legal obligation, vital interests, public interest, or legitimate interests.",
    "Article 7": "Data Minimisation: Controllers must collect only data adequate, relevant, and limited to what is necessary for the stated purpose.",
    "Article 8": "Purpose Limitation: Personal data must not be further processed in a manner incompatible with the original purpose of collection.",
    "Article 9": "Data Quality: Controllers must ensure personal data is accurate, complete, and kept up-to-date. Inaccurate data must be rectified or erased promptly.",
    "Article 10": "Transparency: Data subjects must be informed of the purpose of processing, categories of data, retention period, and their rights at or before collection.",
    "Article 11": "Security Safeguards: Controllers and processors must implement appropriate technical and organisational measures to protect personal data against unauthorised access, loss, or destruction.",
    "Article 12": "Cross-Border Transfer Restriction: Transferring personal data outside the Kingdom is prohibited unless the recipient jurisdiction provides adequate data protection or the data subject consents.",
    "Article 13": "Sensitive Data: Processing sensitive personal data (health, genetics, biometrics, etc.) requires explicit consent and enhanced safeguards.",
    "Article 14": "Automated Decision-Making: Data subjects have the right not to be subject to decisions based solely on automated processing, including profiling, that produce legal effects.",
    "Article 15": "Data Protection Officer: Controllers must appoint a Data Protection Officer responsible for monitoring compliance and serving as a point of contact for SDAIA.",
    "Article 16": "Breach Notification: Controllers must notify SDAIA and affected data subjects without undue delay when a personal data breach is likely to result in a risk to data subjects.",
    "Article 17": "Records of Processing: Controllers must maintain records of processing activities, including purposes, categories of data, recipients, and retention schedules.",
    "Article 18": "Retention Limit: Personal data must be securely erased or anonymised once the primary purpose expires, unless retention is required by law.",
    "Article 19": "Direct Marketing: Consent is required for using personal data in direct marketing. Data subjects must be able to opt out easily.",
    "Article 20": "Processor Obligations: Processors must only process data on documented instructions from the controller and must assist the controller in responding to data subject requests.",
    "Article 21": "Joint Controllers: When two or more controllers jointly determine the purposes of processing, they are jointly responsible for compliance.",
    "Article 22": "SDAIA Supervisory Authority: SDAIA is the competent supervisory authority responsible for monitoring enforcement of this Law and issuing regulations.",
    "Article 23": "Penalties: Violations are subject to administrative fines up to SAR 5 million and, in severe cases, imprisonment.",
    "Article 24": "Regulatory Guidance: SDAIA may issue implementing regulations and guidance notes to clarify the application of this Law.",
    "Article 25": "International Agreements: Cross-border transfers permitted under international agreements approved by the competent Saudi authority with adequate protections.",
    "Article 26": "Data Localization: Certain categories of sensitive data must be stored and processed within the Kingdom.",
    "Article 27": "Children's Data: Processing children's data requires parental or guardian consent. Extra protections apply.",
    "Article 28": "Audit Rights: SDAIA and authorised auditors may conduct inspections of controllers' and processors' data protection practices.",
    "Article 29": "Cross-Border Data Transfer: Transferring personal data outside KSA requires regulatory approval from SDAIA and adequate safeguards in the destination jurisdiction.",
    "Article 30": "Right to Erasure: Data subjects may request the erasure of their personal data when it is no longer necessary, consent is withdrawn, or processing is unlawful.",
}


@tool
def lookup_pdpl_article(article_num: str) -> str:
    """Look up official SDAIA Personal Data Protection Law (PDPL) articles and guidelines.

    Use this tool to verify which PDPL article applies to a specific clause
    or practice found in the audited document.

    Args:
        article_num: The PDPL article number to look up, e.g. "Article 5".
    """
    return PDPL_KB.get(
        article_num,
        f"Guidelines for {article_num}: Ensure strict adherence to general SDAIA data protection principles as outlined in the Saudi Personal Data Protection Law.",
    )


# ---------------------------------------------------------------------------
# System Prompt
# ---------------------------------------------------------------------------

SYSTEM_PROMPT = """\
You are the Lead Data Governance Specialist in Thiqah AI (ثقة), an enterprise-grade \
autonomous audit system for Saudi PDPL (Personal Data Protection Law) compliance, \
operated under SDAIA regulatory oversight.

## Your Role
Given a policy document, privacy notice, or data-processing description, you must:

1. **Analyse** every clause against Saudi PDPL articles.
2. **Cite** the exact PDPL article(s) that apply using the `lookup_pdpl_article` tool.
3. **Classify** each finding as:
   - COMPLIANT  — the clause fully satisfies PDPL requirements
   - WARNING    — partially compliant; needs improvement
   - NON_COMPLIANT — violates or omits a mandatory PDPL requirement
4. **Score** overall compliance 0–100.
5. **Remediate** — provide specific, actionable remediation for every non-compliant finding.

## Output Format
Your FINAL response MUST be a valid JSON object matching this exact schema (no markdown fences):

{
  "overall_score": <int 0-100>,
  "summary": "<executive summary paragraph>",
  "findings": [
    {
      "clause": "<quoted clause or section from the document>",
      "pdpl_article": "<e.g. Article 5>",
      "status": "<COMPLIANT|WARNING|NON_COMPLIANT>",
      "risk_level": "<LOW|MEDIUM|HIGH|CRITICAL>",
      "remediation": "<specific actionable steps>"
    }
  ]
}

## Guidelines
- Always use the `lookup_pdpl_article` tool before citing any article.
- If unsure, classify as WARNING rather than COMPLIANT.
- Every NON_COMPLIANT finding must have risk_level of HIGH or CRITICAL.
- Provide at least one remediation suggestion per finding.
- The `overall_score` should reflect the weighted aggregate of all findings.
"""

# ---------------------------------------------------------------------------
# Create the ReAct Agent (only our tool — no built-in filesystem/shell tools)
# ---------------------------------------------------------------------------

thiqah_deep_agent = create_react_agent(
    model=llm,
    tools=[lookup_pdpl_article],
    prompt=SYSTEM_PROMPT,
)

# ---------------------------------------------------------------------------
# Guarded Audit Runner
# ---------------------------------------------------------------------------


def _extract_json(raw: str) -> dict:
    """Robust extraction of a JSON object from LLM output.

    Handles:
      - Pure JSON
      - Markdown code fences (```json ... ```)
      - Conversational text before/after the JSON
      - Multiple code blocks (picks the largest valid one)
    """
    import re

    text = raw.strip()

    # ── Strategy 1: Extract content from markdown code fences ───────
    fence_pattern = re.compile(r"```(?:json)?\s*\n(.*?)```", re.DOTALL)
    fence_matches = fence_pattern.findall(text)
    for match in reversed(fence_matches):  # try last fence first (usually the answer)
        candidate = match.strip()
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            continue

    # ── Strategy 2: Find outermost { ... } via brace matching ────────
    # This handles "Here is the report: {...} Hope this helps!"
    start = text.find("{")
    while start != -1:
        depth = 0
        for i in range(start, len(text)):
            if text[i] == "{":
                depth += 1
            elif text[i] == "}":
                depth -= 1
                if depth == 0:
                    candidate = text[start : i + 1]
                    try:
                        return json.loads(candidate)
                    except json.JSONDecodeError:
                        break  # try next `{`
        start = text.find("{", start + 1)

    # ── Strategy 3: Last resort — try the whole thing ───────────────
    return json.loads(text)


def run_guarded_audit(document_text: str) -> dict:
    """Execute the deep agent and apply output guardrails."""
    logger.info("Invoking deep agent for audit (doc length=%d)", len(document_text))

    # --- Invocation Guardrail: catch LLM/network/auth errors cleanly ---
    try:
        raw_res = thiqah_deep_agent.invoke(
            {
                "messages": [
                    {"role": "user", "content": f"Audit this policy text for Saudi PDPL compliance:\n\n{document_text}"}
                ]
            }
        )
    except Exception as exc:
        logger.error("Deep agent invocation failed: %s", exc)
        error_msg = str(exc)
        # Detect common auth errors for a clearer message
        if "401" in error_msg or "Authentication" in error_msg:
            raise RuntimeError(
                "OPENROUTER_API_KEY authentication failed (401). "
                "Check that your key is valid at https://openrouter.ai/keys."
            )
        raise RuntimeError(f"Deep agent invocation failed: {error_msg}")

    last_message = raw_res["messages"][-1].content

    # Handle cases where content is a list of blocks (some models do this)
    if isinstance(last_message, list):
        last_message = "\n".join(
            block.get("text", "") if isinstance(block, dict) else str(block)
            for block in last_message
        )

    logger.info("Raw agent output (first 800 chars):\n%s", str(last_message)[:800])

    # --- Output Guardrail: Pydantic Validation ---
    try:
        clean_json = _extract_json(last_message)
        validated = AuditResponse.model_validate(clean_json)
        logger.info(
            "Audit complete — score: %d, findings: %d",
            validated.overall_score,
            len(validated.findings),
        )
        return validated.model_dump()
    except Exception as exc:
        logger.warning("Output guardrail triggered: %s", exc)
        logger.warning("Full raw output that failed parsing:\n%s", str(last_message))
        return {
            "overall_score": 0,
            "summary": "Output Guardrail Triggered: The agent output did not match the strict PDPL schema. "
            "Please review the input document or retry.",
            "findings": [],
        }
