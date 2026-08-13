# 🛡️ Thiqah AI (ثقة) — Saudi PDPL Autonomous Compliance Auditor

> **Author:** Nawaf BinTaleb  
> **Institution:** SDAIA Academy  
> **Program:** Advanced Agentic AI Systems Engineering  
> **GitHub:** [SDAIA Academy GitHub](https://github.com/SDAIAAcademy)

Powered by a LangGraph ReAct agent running **Gemini 2.5 Flash** via OpenRouter, with LangSmith tracing and Pydantic input/output guardrails.

---

## 🏗️ Architecture

### LLM Model — Gemini 2.5 Flash (via OpenRouter)

`google/gemini-2.5-flash` is Google's speed-optimized model in the Gemini 2.5 family:

| Property | Value |
| -------- | ----- |
| **Provider** | Google AI (accessed via OpenRouter) |
| **Architecture** | Transformer-based, distilled for low-latency inference |
| **Context window** | 1,048,576 tokens (1M) |
| **Strengths** | Fast generation, native function calling, structured output |
| **Cost** | $0.30 / $2.50 per 1M tokens (input / output) |
| **Temperature** | 0.1 (low — deterministic compliance analysis) |

The Flash tier trades a small amount of reasoning depth for significantly faster token generation, making it ideal for interactive audit workflows where the user is waiting for a response.

### Agent Layer — LangGraph `create_react_agent`

The agent uses LangGraph's `create_react_agent` — a lightweight ReAct (Reason + Act) state machine with **only our custom tool**. Unlike heavier agent frameworks that inject filesystem, shell, and subagent tools, this agent sees a single tool definition, keeping the context lean and the model focused.

```
                    ┌──────────────────────────────────┐
                    │         Agent State              │
                    │  messages: list[BaseMessage]     │
                    └──────────┬───────────────────────┘
                               │
                    ┌──────────▼───────────┐
                    │   Model Node         │
                    │   (Gemini 2.5 Flash) │
                    │                     │
                    │  Reads messages →   │
                    │  decides: tool call │
                    │  or final answer?   │
                    └──────────┬───────────┘
                               │
                    ┌──────────▼───────────┐
                    │   Router             │
                    └──┬───────────────┬───┘
                       │               │
              tool_calls?         no tool_calls?
                       │               │
           ┌───────────▼──────┐    ┌──▼──────────────┐
           │  Tools Node      │    │  END             │
           │                  │    │  (return result) │
           │  • lookup_       │    └─────────────────┘
           │    pdpl_article  │
           │    (ONLY tool)   │
           └──────────┬───────┘
                      │
                      │ tool result
                      │ appended to messages
                      │
                      └─────────────► back to Model Node
```

**Per audit invocation**, this loop runs 4–8 times:
1. Model reads the policy text → calls `lookup_pdpl_article("Article 5")`
2. Tool returns the PDPL text → model reasons about compliance
3. Model calls `lookup_pdpl_article("Article 12")` for another clause
4. Tool returns → model cross-references
5. …repeats for each relevant article…
6. Model emits final JSON response → loop ends

### Full System Stack

```
┌─────────────────────────────────────────────────────────────┐
│  BROWSER (Next.js 14 + Tailwind + Lucide)                   │
│  localhost:3000                                             │
│                                                             │
│  FileUpload → auditFile() → fetch('localhost:8000/api/...') │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP POST (direct, CORS: allow *)
                           │ multipart/form-data or JSON
┌──────────────────────────▼──────────────────────────────────┐
│  FASTAPI BACKEND (uvicorn, localhost:8000)                  │
│                                                             │
│  1. INPUT GUARDRAIL                                         │
│     validate_input_document(text)                           │
│     → checks: 50 ≤ len ≤ 50,000 chars                       │
│                                                             │
│  2. AGENT EXECUTION                                         │
│     run_guarded_audit(text)                                 │
│     ┌───────────────────────────────────────────────┐       │
│     │  langgraph.prebuilt.create_react_agent()      │       │
│     │  CompiledStateGraph (LangGraph)               │       │
│     │                                                │       │
│     │  model = ChatOpenAI(                           │       │
│     │    "google/gemini-2.5-flash",                  │       │
│     │    base_url="openrouter.ai/api/v1"             │       │
│     │  )                                             │       │
│     │                                                │       │
│     │  tools = [lookup_pdpl_article]                 │       │
│     │         (only this tool — no built-ins)        │       │
│     │                                                │       │
│     │  → invoke({messages: [...]})                   │       │
│     │  → ReAct loop (4–8 LLM round-trips)            │       │
│     └───────────────────────┬───────────────────────┘       │
│                             │ raw JSON string                │
│  3. OUTPUT GUARDRAIL        ▼                                │
│     _extract_json(raw)                                      │
│     → AuditResponse.model_validate(dict)                    │
│     → Pydantic schema enforcement                           │
│     → fallback: score=0 if validation fails                 │
│                                                             │
│  4. RESPONSE                                                │
│     return AuditResponse JSON                               │
└──────────────────────────┬──────────────────────────────────┘
                           │
              ┌────────────▼─────────────┐
              │  OpenRouter API          │
              │  https://openrouter.ai   │
              │                          │
              │  Routes to: Gemini 2.5   │
              │  Flash (Google AI)       │
              └──────────────────────────┘

  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─
  SIDE CHANNEL: LangSmith Tracing
  Every LLM call + tool call logged to smith.langchain.com
  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─
```

### Key Design Properties

- **Lean tool surface** — the agent sees only `lookup_pdpl_article`, not filesystem/shell/subagent tools, keeping context small and the model focused
- **Stateless** — each audit is independent; no session persistence (could add a LangGraph `checkpointer` for that)
- **Guardrail sandwich** — input validated before the agent, output validated after, so malformed LLM output never reaches the client
- **Tool-grounded** — the agent must look up PDPL articles before citing them, reducing hallucination
- **Model-agnostic** — swapping the LLM is a one-line change in `graph.py`; the ReAct loop works with any OpenAI-compatible model on OpenRouter
- 
### Key Challenges

- **Frontend RTT** — an RTT penalty from vercel due to (free tier) sub, solution might involve improving the api wiring
- **Backend RTT** — a heavy RTT penalty from fly.io (free tier) , solution might involve paying for a good backend provider
- **Gemini Flash** — a heavu RTT penalty specially during high load times, solution might involve switching to a model with a lesser load with a higher tps
-

### Performance

| Document type | Typical audit time | Score range |
| ------------- | ------------------ | ----------- |
| Short / obviously non-compliant | ~20–25s | 0–20 |
| Long / detailed policy | ~50–70s | varies |
| Mixed compliance | ~40–60s | 30–70 |

Times vary because the agent makes 4–8 LLM round-trips (one per tool lookup + final answer), and longer documents trigger more article lookups.

---

## 📁 Project Structure

```
AAASEC/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── models.py              # Pydantic guardrail models (shared)
│   │   ├── main.py                # FastAPI app, input guardrail, endpoints
│   │   └── agents/
│   │       ├── __init__.py
│   │       └── graph.py           # ReAct agent, @tool, output guardrail
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── app/
│   │   ├── layout.tsx             # Root layout
│   │   ├── page.tsx               # Main dashboard page
│   │   └── globals.css            # Global styles + Tailwind
│   ├── components/
│   │   ├── Header.tsx             # App header
│   │   ├── FileUpload.tsx         # Drag-drop + text input
│   │   ├── ScoreCard.tsx          # Animated compliance scorecard
│   │   ├── FindingsList.tsx       # Expandable findings cards
│   │   └── LoadingSkeleton.tsx    # Loading state
│   ├── lib/
│   │   ├── api.ts                 # API client
│   │   └── types.ts               # TypeScript types (mirror Pydantic)
│   ├── package.json
│   ├── next.config.js
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── postcss.config.js
├── streamlit/
│   ├── app.py                     # Streamlit fallback frontend
│   └── requirements.txt
├── test_docs/
│   ├── 01_critical_noncompliant.md
│   ├── 02_compliant.md
│   └── 03_mixed_warning.md
├── vercel.json                    # Vercel deployment config
├── .gitignore
└── README.md
```

---

## 🚀 Quick Start

### 1. Backend (FastAPI + LangGraph)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — set OPENROUTER_API_KEY (required) and LANGCHAIN_API_KEY (optional)

# Run
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`.
- **Docs:** `http://localhost:8000/docs`
- **Health:** `http://localhost:8000/health`

### 2. Frontend (Next.js 14)

```bash
cd frontend
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local — set NEXT_PUBLIC_API_URL if backend is not on localhost:8000

# Run dev server
npm run dev
```

Open `http://localhost:3000`.

> **Note:** The frontend calls the backend **directly** (no Next.js proxy) to avoid timeout issues with long-running agent requests. CORS is set to allow all origins. The `NEXT_PUBLIC_API_URL` env var controls the backend URL (defaults to `http://localhost:8000`).

### 3. Streamlit Fallback (optional)

```bash
cd streamlit
pip install -r requirements.txt
streamlit run app.py
```

---

## 🔌 API Reference

### `POST /api/v1/audit`

Audit a document by text.

**Request:**
```json
{
  "document_text": "We collect personal data from users..."
}
```

**Response (200):**
```json
{
  "overall_score": 72,
  "summary": "The policy partially complies with PDPL...",
  "findings": [
    {
      "clause": "We share data with third parties",
      "pdpl_article": "Article 12",
      "status": "NON_COMPLIANT",
      "risk_level": "CRITICAL",
      "remediation": "Specify the jurisdictions and ensure adequate safeguards..."
    }
  ]
}
```

**Guardrail Errors:**
| Status | Condition                              |
| ------ | -------------------------------------- |
| 400    | Empty text or < 50 characters          |
| 413    | Text exceeds 50,000 characters         |
| 502    | Agent output failed schema validation  |
| 503    | LLM invocation error (auth, network)   |

### `POST /api/v1/audit/upload`

Audit a file upload (`.txt`, `.md`, `.pdf`, etc.). Accepts `multipart/form-data`. PDF files are parsed via PyMuPDF.

### `GET /health`

Service health check — reports `openrouter_configured` and `langsmith_enabled` status.

---

## 🛡️ Guardrails

### Input Guardrail
- **Minimum length:** 50 characters
- **Maximum length:** 50,000 characters
- Rejects empty / whitespace-only input with HTTP 400/413

### Output Guardrail
- Agent output is parsed using a robust JSON extractor (handles markdown fences, conversational text, brace matching)
- Parsed JSON is validated against the `AuditResponse` Pydantic model
- If validation fails, a sanitized fallback schema is returned (score 0, empty findings)
- Prevents malformed LLM output from reaching the client

### Invocation Guardrail
- LLM invocation errors (auth, timeout, network) are caught and returned as clean HTTP 503 responses with human-readable messages

---

## 📊 LangSmith Tracing

Tracing is enabled by default. Set these environment variables to log traces:

```env
LANGCHAIN_TRACING_V2=true
LANGCHAIN_API_KEY=lsv2_your_key
LANGCHAIN_PROJECT=Thiqah-AI-PDPL
```

View traces at [smith.langchain.com](https://smith.langchain.com). Each LLM call, tool invocation, and agent step is logged for debugging and observability.

---

## ☁️ Deployment

### Frontend (Vercel)

1. **Push to GitHub.**
2. **Import the repo** into Vercel.
3. **Set environment variables:**
   - `NEXT_PUBLIC_API_URL` → your deployed backend URL
4. **Deploy.** Vercel will run `npm install && npm run build` in `frontend/`.

The `vercel.json` config handles the build pipeline automatically.

### Backend (Docker — any platform)

Use the included `Dockerfile` to deploy to any container platform:

```bash
cd backend
docker build -t thiqah-ai .
docker run -p 8000:8000 --env-file .env thiqah-ai
```

Works on Render, Railway, Fly.io, AWS ECS, Google Cloud Run, etc.

---

## 🔧 Configuration

| Variable                | Where     | Description                                |
| ----------------------- | --------- | ------------------------------------------ |
| `OPENROUTER_API_KEY`    | backend   | OpenRouter API key for Gemini 2.5 Flash    |
| `LANGCHAIN_API_KEY`     | backend   | LangSmith API key (optional)               |
| `LANGCHAIN_TRACING_V2`  | backend   | Enable tracing (default: `true`)           |
| `LANGCHAIN_PROJECT`     | backend   | LangSmith project name                     |
| `NEXT_PUBLIC_API_URL`   | frontend  | Backend URL (default: `localhost:8000`)    |

### Changing the Model

The model is configured in `backend/app/agents/graph.py`:

```python
llm = ChatOpenAI(
    model="google/gemini-2.5-flash",   # ← change this line
    api_key=os.getenv("OPENROUTER_API_KEY"),
    base_url="https://openrouter.ai/api/v1",
    temperature=0.1,
)
```

Any OpenAI-compatible model on OpenRouter works — just update the model string. See available models at [openrouter.ai/models](https://openrouter.ai/models).

---

## 🧪 Test Documents

Three sample documents are included in `test_docs/` for testing the full risk spectrum:

| File | Expected Score | Description |
| ---- | -------------- | ----------- |
| `01_critical_noncompliant.md` | ~5–10 (Critical) | Deliberately violates every PDPL requirement |
| `02_compliant.md` | ~80–90 (Compliant) | Well-structured bank privacy notice |
| `03_mixed_warning.md` | ~30–40 (Warning) | Health app with partial compliance gaps |

---

DEMO LINK: https://thiqah-dusky.vercel.app/


## Screenshots

<img width="1303" height="953" alt="image" src="https://github.com/user-attachments/assets/bfeddae6-14da-464f-bb77-4cbf1df19dbe" />
<img width="1283" height="827" alt="image" src="https://github.com/user-attachments/assets/5b3c4dd0-3964-4681-96f7-2a721233346d" />
<img width="1402" height="922" alt="image" src="https://github.com/user-attachments/assets/9168fc05-22c8-4bc3-88b4-b57fa8867994" />


## 📜 License

© 2026 Thiqah AI. All rights reserved.
