# Architecture

**SafetyLens** is a read-only, offline-first, pre-lock **Individual Case Safety Report (ICSR) quality review engine & full-stack 3D Studio**. It inspects structured case fields, clinical narratives, follow-up correspondence, supporting source documents, reference labels, and peer cases to surface explainable review findings *before* a case is locked and submitted.

> **Core design boundary:** SafetyLens surfaces traceable *questions for qualified reviewers* — it never auto-edits case data, treats a source passage as automatic authority, or replaces clinical/regulatory judgment.

---

## Full-Stack System Flow

```mermaid
flowchart LR
    subgraph Inputs["Read-Only Inputs"]
        J["Case JSON\n(structured + narrative + sources + follow-ups)"]
        X["ICH E2B(R3) XML\n(safetylens/e2b_loader.py)"]
        GF["Guided Form / Sandbox\n(browser builder)"]
        L["Reference Labels\n(version, jurisdiction, dates)"]
        CFG["config.toml\n(paths, lexicons, weights)"]
    end

    subgraph Engine["Deterministic Python Core (Offline)"]
        P["Parsers\nunits (Decimal) · dates · frequency · ConText"]
        R["Check Registry\n(C1–C15)"]
        S["Risk Scoring · Readiness Gate\n& OCR / Transposition Tags"]
    end

    subgraph Interfaces["Runtime Interfaces"]
        CLI["CLI Entry Point\n(main.py)"]
        API["FastAPI REST Server\n(api/server.py)"]
        ST["Optional Streamlit UI\n(app.py)"]
    end

    subgraph Web["React 19 + Three.js 3D Studio (frontend/)"]
        UI["5 Hash Routes (Code-Split)\nOverview · Workbench · How It Works · Sandbox · About"]
        WGL["Three.js WebGL Scenes\nRiskUniverse3D · EvalMetrics3D · MiniRiskBeacon3D"]
        PRV["Client-Side Preview\n(previewEvaluator.ts: C1/C3/C5/C6)"]
    end

    subgraph Static["Zero-Backend Publishing"]
        EXP["scripts/export_static_data.py\n(JSON/CSV snapshots)"]
        GHP["GitHub Pages\n(.github/workflows/pages.yml)"]
    end

    subgraph Feedback["Closed-Loop HITL Feedback"]
        FB["Append-Only JSONL Log\n(or localStorage on Pages)"]
        HL["Live Rule Health\n& Noisy-Rule Thresholds"]
    end

    J & X & GF --> P
    L --> R
    CFG --> P & R & S
    P --> R --> S
    S --> CLI & API & ST
    API --> UI
    UI --> WGL & PRV
    API --> EXP --> GHP --> UI
    UI & CLI --> FB --> HL
    HL -. "threshold review" .-> CFG
```

---

## Key Architectural Decisions

1. **Decoupled read-only sidecar:** Cases are loaded from JSON or ICH E2B(R3) XML snapshots without mutating the source database or blocking case entry. Deterministic checks run in **~2.73 ms/case** mean latency (`p95 2.83 ms`, 50-run benchmark).
2. **Configuration over code:** All file locations, synonym dictionaries, unit aliases, negation/temporality triggers, dose/date tolerances, risk weights, and feedback-alert thresholds live in `config.toml` rather than Python modules.
3. **Strict five-part finding contract:** Every check emits immutable `Finding` records separating:
   - **What was found** — specific field, statement, or assessment needing review
   - **Why it was flagged** — rule rationale, mismatch, or cross-case pattern
   - **Where the evidence is** — case field, source document ID/version/page, and quoted passage
   - **What remains uncertain** — partial dates, locale ambiguity, conflicting sources, or possible OCR/transposition errors
   - **What needs review** — neutral question for the reviewer (never an automated correction)
4. **Legitimate variation awareness:** Cross-case checks explicitly carry jurisdiction, label version, and assessment date context so valid regulatory differences (for example, EU vs. US label updates) are not flagged as errors.
5. **Closed-loop continuous improvement:** Reviewer dispositions (`confirmed`, `dismissed`, `needs_followup`) append to a JSONL audit log keyed by a deterministic finding hash (or browser `localStorage` when viewing the static GitHub Pages build). Live per-rule precision metrics highlight noisy rules without altering case records.
6. **Dual hosting compatibility:** The React 19 frontend uses hash-safe routing (`#/`, `#/workbench`, `#/how-it-works`, `#/sandbox`, `#/about`), `base: "./"`, and `VITE_API_BASE_URL` / auto-detection so the exact same build runs connected to FastAPI or statically on GitHub Pages with an honest `C1/C3/C5/C6` client-side preview evaluator.
7. **Optional LLM adapter boundary:** Core detection, arithmetic, date logic, and evidence linking are 100% deterministic and offline. An optional explainer hook (`safetylens/llm_hook.py`) remains disabled by default.

---

## Module Layout

```text
├── config.toml                   # All thresholds, lexicons, paths, and risk weights
├── pyproject.toml                # Project metadata and pytest configuration
├── requirements.txt              # Python runtime + FastAPI + test dependencies
├── main.py                       # CLI entry point (check, batch, readiness, eval, stress, feedback, health)
├── app.py                        # Optional standalone Streamlit reviewer workbench
├── api/server.py                 # Hardened FastAPI REST API + SPA static host
├── scripts/
│   └── export_static_data.py     # Exports JSON/CSV snapshots for GitHub Pages
├── safetylens/
│   ├── config.py                 # Typed TOML configuration loader
│   ├── models.py                 # CaseRecord, SourceDoc, LabelRef, Finding, FeedbackRecord
│   ├── e2b_loader.py             # DefusedXML ICH E2B(R3)-style XML adapter + UCUM mapping
│   ├── readiness.py              # Orthogonal Completeness x Consistency pre-lock gate
│   ├── scoring.py                # Risk scoring + OCR/transposition uncertainty analysis
│   ├── feedback.py               # Append-only feedback store + per-rule health metrics
│   ├── reporting.py              # Five-part console, JSON, CSV (pandas) exports
│   ├── html_report.py            # Self-contained HTML workbench (quadrant + timelines)
│   ├── evaluation.py             # Controlled synthetic benchmark & latency runner
│   ├── stress_test.py            # Adversarial noise channels & low-prevalence simulation
│   ├── llm_hook.py               # Optional disabled-by-default phrasing adapter
│   ├── parsers/                  # units (Decimal), dates, frequency, ConText, regex_cache
│   └── checks/                   # Independent rule modules C1–C15 + registry
├── frontend/                     # React 19 + TypeScript + Vite 6 + Tailwind v4 + Three.js
│   ├── public/favicon.svg        # Aperture Shield favicon
│   └── src/
│       ├── api.ts                # Live API + VITE_API_BASE_URL + static Pages fallback
│       ├── lib/                  # router.ts (hash routing), threeUtils.ts, previewEvaluator.ts
│       ├── data/glossary.ts      # Plain-English metadata for C1–C15, tags, presets & tour
│       └── components/           # Logo, Navbar, Footer, CommandPalette, DotGrid, 3D scenes & views
├── data/                         # Synthetic cases (25), labels (5), E2B(R3) XML sample (1)
├── tests/                        # Unit, clean-baseline, edge-case, hold-out, security, and API tests (88)
└── docs/                         # Guides, architecture, evaluation, assets (Obsidian/Ember SVGs)
```

---

## Data Contracts & Performance Guardrails

- **Input model (`CaseRecord`):** Structured fields (patient, suspect product, concomitant products, events, assessments), free-text `narrative`, dated/paginated `source_documents`, and timestamped `follow_ups`.
- **Single-case checks (`C1–C9`, `C11–C13`, `C15`):** Evaluate one `CaseRecord` (plus optional `LabelRef` catalog) independently and deterministically.
- **Batch / cross-case checks (`C10`, `C14`):** Compare a collection of `CaseRecord` instances for label-version/listedness divergence within the same jurisdiction and fuzzy duplicate/related-case candidates.
- **Feedback model (`FeedbackRecord`):** Tracks human decisions against `finding_hash` (stable SHA-256 prefix over `case_id`, `check_id`, `what_was_found`, and `where_evidence_is`).
- **Browser WebGL budget:** `frontend/src/lib/threeUtils.ts` caps `devicePixelRatio <= 1.5`, pauses `requestAnimationFrame` when `document.hidden` or off-screen via `IntersectionObserver`, honors `prefers-reduced-motion: reduce`, and recursively disposes geometries, materials, and `CanvasTexture` maps on unmount.
