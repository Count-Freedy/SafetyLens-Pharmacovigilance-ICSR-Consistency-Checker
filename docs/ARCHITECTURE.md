# Architecture

**SafetyLens** is a read-only, pre-lock **Individual Case Safety Report (ICSR) quality review engine**. It inspects structured case fields, clinical narratives, follow-up correspondence, supporting source documents, reference labels, and comparable cases to surface explainable review findings *before* a case is locked and submitted.

> **Core design boundary:** SafetyLens surfaces traceable *questions for qualified reviewers* — it never auto-edits case data, treats a source passage as automatic authority, or replaces clinical/regulatory judgment.

---

## System Flow

```mermaid
flowchart LR
    subgraph Input["Read-Only Inputs"]
        C["Case JSON\n(structured + narrative + sources + follow-ups)"]
        L["Reference Labels\n(version, jurisdiction, effective window)"]
        CFG["config.toml\n(paths, lexicons, tolerances, weights)"]
    end

    subgraph Engine["SafetyLens Sidecar Engine"]
        P["Deterministic Parsers\n(units · dates · frequency · ConText scope)"]
        R["Check Registry\n(C1–C15)"]
        S["Risk Scoring &\nUncertainty / OCR Tagging"]
    end

    subgraph Outputs["Explainable Outputs"]
        F["Five-Part Findings\n(console · JSON · CSV · HTML)"]
        HITL["Reviewer Feedback Log\n(Confirm / Dismiss JSONL)"]
        H["Rule Health & Precision\nMetrics"]
    end

    C --> P
    L --> R
    CFG --> P
    CFG --> R
    CFG --> S
    P --> R --> S --> F
    F --> HITL --> H
    H -. "threshold review" .-> CFG
```

---

## Key Architectural Decisions

1. **Decoupled read-only sidecar:** Cases are loaded from JSON snapshots without mutating the source database or blocking case entry. Deterministic checks execute in milliseconds per case, keeping reviewer workflows responsive.
2. **Configuration over code:** All file locations, synonym dictionaries, unit aliases, negation/temporality triggers, dose/date tolerances, risk weights, and feedback-alert thresholds live in `config.toml` rather than Python modules.
3. **Strict five-part finding contract:** Every check emits immutable `Finding` records separating:
   - **What was found** — specific field, statement, or assessment needing review
   - **Why it was flagged** — rule rationale, mismatch, or cross-case pattern
   - **Where the evidence is** — case field, source document ID/version/page, and quoted passage
   - **What remains uncertain** — partial dates, locale ambiguity, conflicting sources, or possible OCR/transposition errors
   - **What needs review** — neutral question for the reviewer (never an automated correction)
4. **Legitimate variation awareness:** Cross-case checks explicitly carry jurisdiction, label version, and assessment date context so valid regulatory differences (for example, different regional labels) are not flagged as errors.
5. **Closed-loop continuous improvement:** Reviewer dispositions (`confirmed`, `dismissed`, `needs_followup`) append to a JSONL audit log keyed by a deterministic finding hash. Live per-rule precision metrics highlight noisy rules without altering case records or silently hiding safety-critical checks.
6. **Optional LLM adapter boundary:** Core detection, arithmetic, date logic, and evidence linking are 100% deterministic and offline. An optional explainer hook can be toggled in configuration for phrasing assistance without introducing hallucination into detection.

---

## Module Layout

```text
├── config.toml                   # All thresholds, lexicons, paths, and risk weights
├── pyproject.toml                # Package metadata and pytest configuration
├── requirements.txt              # Runtime dependencies (optional UI extras noted)
├── main.py                       # CLI entry point (check, batch, eval, feedback, report)
├── app.py                        # Optional interactive Streamlit reviewer workbench
├── safetylens/
│   ├── config.py                 # Typed TOML configuration loader
│   ├── models.py                 # CaseRecord, SourceDoc, LabelRef, Finding, FeedbackRecord
│   ├── e2b_loader.py             # Read-only ICH E2B(R3)-style XML adapter + UCUM mapping
│   ├── readiness.py              # Orthogonal Completeness x Consistency pre-lock gate
│   ├── scoring.py                # Risk scoring + OCR/transposition uncertainty analysis
│   ├── feedback.py               # Append-only feedback store + per-rule health metrics
│   ├── reporting.py              # Five-part console, JSON, CSV (pandas) exports
│   ├── html_report.py            # Self-contained HTML workbench (quadrant + timelines)
│   ├── evaluation.py             # Controlled synthetic benchmark & latency runner
│   ├── stress_test.py            # Adversarial noise channels & low-prevalence simulation
│   ├── llm_hook.py               # Optional disabled-by-default phrasing adapter
│   ├── parsers/
│   │   ├── units.py              # Decimal strength/dose parsing & unit normalization
│   │   ├── dates.py              # Strict, partial, and DMY/MDY ambiguity-aware dates
│   │   ├── frequency.py          # Regimen wording → daily intake multiplier
│   │   └── context.py            # Negation, temporality & clause-boundary scope
│   └── checks/                   # Independent rule modules C1–C15 + registry
├── data/
│   ├── cases/                    # Synthetic baseline, scenario, and edge-case JSONs
│   └── labels/                   # Illustrative reference labels
├── tests/                        # Unit, clean-baseline, edge-case, and eval tests
└── docs/                         # Technical documentation & evaluation report
```

---

## Data Flow Contracts

- **Input model (`CaseRecord`):** Holds structured fields (patient, suspect product, concomitant products, events, assessments), free-text `narrative`, dated/paginated `source_documents`, and timestamped `follow_ups`.
- **Single-case checks (`C1–C9`, `C11–C13`, `C15`):** Evaluate one `CaseRecord` (plus optional `LabelRef` catalog) independently and deterministically.
- **Batch / cross-case checks (`C10`, `C14`):** Compare a collection of `CaseRecord` instances for label-version/listedness divergence across comparable product–event pairs and fuzzy duplicate/related-case candidates.
- **Feedback model (`FeedbackRecord`):** Tracks human decisions against `finding_hash` (stable SHA-256 prefix over `case_id`, `check_id`, `what_was_found`, and `where_evidence_is`) to support reproducible rule-health tracking across reruns.
