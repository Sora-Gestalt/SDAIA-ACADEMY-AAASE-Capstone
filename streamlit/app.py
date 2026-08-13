"""
Thiqah AI — Streamlit Frontend (fallback / local testing).

Provides file upload and streaming results for PDPL compliance audits.
Run with:  streamlit run app.py

Make sure the FastAPI backend is running on BACKEND_URL (default localhost:8000).
"""

import os
import json
import requests
import streamlit as st

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")

st.set_page_config(
    page_title="Thiqah AI — PDPL Auditor",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# ---------------------------------------------------------------------------
# Header
# ---------------------------------------------------------------------------
st.markdown(
    """
    <style>
        .main-header {
            text-align: center;
            padding: 1rem 0 2rem;
        }
        .main-header h1 {
            font-size: 2.5rem;
            background: linear-gradient(135deg, #38bdf8, #818cf8, #c084fc);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .risk-critical { color: #ef4444; font-weight: bold; }
        .risk-high     { color: #f97316; font-weight: bold; }
        .risk-medium   { color: #eab308; font-weight: bold; }
        .risk-low      { color: #22c55e; font-weight: bold; }
    </style>
    """,
    unsafe_allow_html=True,
)

st.markdown(
    '<div class="main-header">'
    "<h1>🛡️ Thiqah AI (ثقة)</h1>"
    "<p>Saudi PDPL Autonomous Compliance Auditor — Powered by deepagents</p>"
    "</div>",
    unsafe_allow_html=True,
)

# ---------------------------------------------------------------------------
# Input — file upload + text area
# ---------------------------------------------------------------------------
col1, col2 = st.columns([1, 1])

with col1:
    uploaded_file = st.file_uploader(
        "📤 Upload Policy Document",
        type=["txt", "md", "pdf", "csv", "json"],
        help="Upload a privacy policy or data governance document for PDPL audit.",
    )

with col2:
    manual_text = st.text_area(
        "✏️ Or paste document text manually",
        height=150,
        placeholder="Paste your privacy policy text here...",
    )

# Determine input
document_text = ""
if uploaded_file is not None:
    try:
        document_text = uploaded_file.read().decode("utf-8")
    except UnicodeDecodeError:
        document_text = uploaded_file.read().decode("latin-1")
elif manual_text.strip():
    document_text = manual_text.strip()

# ---------------------------------------------------------------------------
# Audit Button
# ---------------------------------------------------------------------------
if st.button(
    "🔍 Run PDPL Compliance Audit",
    disabled=not document_text or len(document_text) < 50,
    use_container_width=True,
    type="primary",
):
    if len(document_text) < 50:
        st.warning("Document text must be at least 50 characters.")
    else:
        with st.spinner("🤖 Deep agent is analysing your document against PDPL articles..."):
            try:
                response = requests.post(
                    f"{BACKEND_URL}/api/v1/audit",
                    json={"document_text": document_text},
                    timeout=120,
                )
                response.raise_for_status()
                result = response.json()
            except requests.exceptions.ConnectionError:
                st.error(
                    f"❌ Cannot connect to backend at `{BACKEND_URL}`. "
                    "Is the FastAPI server running?"
                )
                st.stop()
            except requests.exceptions.HTTPError as e:
                detail = "Unknown error"
                try:
                    detail = response.json().get("detail", str(e))
                except Exception:
                    pass
                st.error(f"❌ Audit failed: {detail}")
                st.stop()
            except Exception as e:
                st.error(f"❌ Unexpected error: {e}")
                st.stop()

        # -------------------------------------------------------------------
        # Results — Scorecard
        # -------------------------------------------------------------------
        score = result.get("overall_score", 0)
        summary = result.get("summary", "")
        findings = result.get("findings", [])

        if score >= 80:
            score_color = "green"
        elif score >= 50:
            score_color = "orange"
        else:
            score_color = "red"

        st.markdown("---")
        st.markdown("## 📊 Compliance Scorecard")

        mcol1, mcol2, mcol3, mcol4 = st.columns(4)
        with mcol1:
            st.metric("Overall Score", f"{score}/100")
        with mcol2:
            st.metric("Total Findings", len(findings))
        with mcol3:
            compliant = sum(1 for f in findings if f.get("status") == "COMPLIANT")
            st.metric("Compliant", compliant)
        with mcol4:
            non_compliant = sum(1 for f in findings if f.get("status") == "NON_COMPLIANT")
            st.metric("Non-Compliant", non_compliant)

        # Progress bar for score
        st.progress(score / 100, text=f"Compliance Level: {score}%")

        st.info(f"📋 **Executive Summary:** {summary}")

        # -------------------------------------------------------------------
        # Results — Detailed Findings
        # -------------------------------------------------------------------
        st.markdown("## 📋 Detailed Findings")

        if not findings:
            st.success("✅ No compliance issues found!")
        else:
            for i, finding in enumerate(findings, 1):
                risk = finding.get("risk_level", "MEDIUM")
                status = finding.get("status", "WARNING")

                if risk == "CRITICAL":
                    icon, color = "🔴", "risk-critical"
                elif risk == "HIGH":
                    icon, color = "🟠", "risk-high"
                elif risk == "MEDIUM":
                    icon, color = "🟡", "risk-medium"
                else:
                    icon, color = "🟢", "risk-low"

                with st.expander(
                    f"{icon} Finding #{i}: {finding.get('clause', 'N/A')} — "
                    f"[{status}]",
                    expanded=i <= 3,
                ):
                    fcol1, fcol2 = st.columns(2)
                    with fcol1:
                        st.markdown(f"**PDPL Article:** `{finding.get('pdpl_article', 'N/A')}`")
                    with fcol2:
                        st.markdown(
                            f"**Risk Level:** <span class='{color}'>{risk}</span>",
                            unsafe_allow_html=True,
                        )

                    st.markdown(f"**Remediation:**")
                    st.write(finding.get("remediation", "No remediation provided."))

        # Download button for JSON report
        st.download_button(
            label="📥 Download Full Report (JSON)",
            data=json.dumps(result, indent=2, ensure_ascii=False),
            file_name="thiqah_pdpl_audit_report.json",
            mime="application/json",
        )

# Sidebar info
with st.sidebar:
    st.markdown("### ℹ️ About Thiqah AI")
    st.markdown(
        """
        **Thiqah AI (ثقة)** is an autonomous compliance auditor
        for the Saudi **Personal Data Protection Law (PDPL)**.

        **Tech Stack:**
        - 🧠 DeepSeek V4 Pro via OpenRouter
        - 🔧 `deepagents` framework
        - 📊 LangSmith tracing
        - 🛡️ Pydantic output guardrails
        """
    )
    st.markdown(f"**Backend:** `{BACKEND_URL}`")
    st.markdown("---")
    st.caption("Built for SDAIA • 2026")
