# Problem Statement & Proposed Solution

> **Scope & compliance boundary:** SafetyLens is an independent, local-first, open-source decision-support prototype built solely on **synthetic, illustrative data**. It is **not** a validated GxP computerized system and does not replace qualified clinical or regulatory review. See [LIMITATIONS_AND_GOVERNANCE.md](LIMITATIONS_AND_GOVERNANCE.md).

---

## 1. The Problem: Completeness ≠ Consistency

Pharmacovigilance teams process **Individual Case Safety Reports (ICSRs)** that combine structured database fields (for example, ICH E2B(R3) codes for drug strength, dosing interval, onset date, seriousness, and outcome) with unstructured clinical narratives, discharge summaries, reporter letters, and follow-up emails.

Three recurring gaps let critical defects slip through to case lock:

1. **Schema validation only checks completeness and format.**  
   A database rule can confirm that `strength` is a valid number (`50 mg`), `frequency` is a valid picklist entry (`once daily`), `seriousness_hospitalisation` is boolean (`false`), and `outcome` is coded (`recovered`). Every field passes individually — even when the attached discharge letter states `5 mg`, `twice daily`, `hospitalised 2 days`, and `not fully resolved`.
2. **Manual sampling audits miss real risk.**  
   Post-entry QC teams often sample a fraction of closed cases under tight regulatory clock pressures (for example, expedited reporting timelines triggered by seriousness). Sampling neither catches every defect nor stops a contradictory case *before* lock.
3. **Naive LLM wrappers introduce unacceptable risks for core detection.**  
   Passing sensitive safety reports to external cloud LLMs creates privacy/PHI exposure, non-deterministic answers across runs, hidden API costs, silent hallucinations in dose arithmetic, and poor auditability during regulatory inspection.

---

## 2. The Solution: Deterministic Pre-Lock Consistency Engine

SafetyLens runs **read-only, offline, API-key-free** alongside the case intake workflow and checks **100% of cases** before lock.

### Core Engineering Pillars

| Pillar | What SafetyLens Implements | Why It Beats Naive Alternatives |
| :--- | :--- | :--- |
| **15 Deterministic Rules (`C1–C15`)** | Strength (`C1`), onset/timeline (`C2`), frequency (`C3`), daily-dose math (`C4`), hospitalisation (`C5`), outcome (`C6`), stale product after correction (`C7`), uncoded symptoms (`C8`), dechallenge & peer causality (`C9`), label effective-date & jurisdiction validity (`C10`), label regimen/indication (`C11`), partial follow-up propagation (`C12`), demographic conflicts (`C13`), fuzzy duplicate linkage (`C14`), and traceability (`C15`) | Reproducible, version-controlled, zero hallucinations, sub-5 ms/case latency (`3.346 ms` mean on benchmark) |
| **Exact `Decimal` Unit Math** | `safetylens/parsers/units.py` converts `g`/`mg`/`mcg`/`μg`/`µg` using `decimal.Decimal` instead of binary floats | Eliminates `0.1 + 0.2` floating-point drift and catches true `10×`/`100×` errors while recognizing `500 µg == 0.5 mg` |
| **ConText-Style Scope Filtering** | `safetylens/parsers/context.py` applies configurable pre-/post-negation triggers, pseudo-negations, clause terminators, and historical-time guards (inspired by Harkema et al., 2009) | Prevents noisy false alarms on `"no hospitalisation"`, `"ruled out"`, or `"hospitalised in 2019"` without heavy model downloads |
| **Native ICH E2B(R3) XML Ingestion** | `safetylens/e2b_loader.py` maps standard E2B(R3) tags (`C.1.1`, `D.2.2a`, `E.i.3.2c`, `G.k.4.r.*`, `H.1`) and UCUM dosing intervals (`0.5 d` → `twice daily`) directly into `CaseRecord` | Connects directly to pharmacovigilance interchange exports without custom JSON pre-conversion |
| **Five-Part Explainable Contract** | Every `Finding` separates: *(1) What was found · (2) Why flagged · (3) Where the evidence is · (4) What remains uncertain · (5) Question for the reviewer* | Treats source text as **evidence to investigate**, never as unquestioned truth; surfaces OCR/zero-drop and digit-transposition uncertainty explicitly |
| **Orthogonal Pre-Lock Readiness Gate** | `safetylens/readiness.py` pairs vigiGrade-inspired **Completeness (`0.0–1.0`)** with **Consistency (`0–100`)** to classify `READY_TO_LOCK`, `REVIEW_RECOMMENDED`, or `HOLD_BEFORE_LOCK` | Proves `ICSR-103` (`1.00` completeness, `3/100` consistency) and `ICSR-110` (`1.00` completeness, `20/100` consistency) are caught before lock (`--strict` returns exit code `2`) |
| **Closed-Loop JSONL Feedback** | Reviewer dispositions (`confirmed`, `dismissed`, `needs_followup`) append to an immutable JSONL log keyed by a deterministic finding hash (`safetylens/feedback.py`) | Continuously surfaces noisy rules (`NOISY_REVIEW_THRESHOLD`) for `config.toml` tuning without mutating source case data |

---

## 3. Key Engineering Trade-Offs

| Decision | Trade-Off Accepted | Why Worth It |
| :--- | :--- | :--- |
| **Rules + lexicons instead of mandatory LLM** | Lower recall on heavily paraphrased or corrupted text (e.g., `5 mq` / `5O mg` OCR noise drops `ICSR-101` in stress tests) | 100% deterministic, zero API cost, auditable, `0.0%` clean/hard-negative FPR; optional LLM phrasing seam (`safetylens/llm_hook.py`) remains disabled by default |
| **TOML config (`config.toml`) over hardcoded constants** | Slightly more upfront config structure | Safety/QA engineers can tune tolerances, lexicons, risk weights, and alert thresholds without touching Python code |
| **Read-only sidecar over DB plugins** | Does not auto-fix database fields | Preserves human accountability, avoids locking production databases, and fits any intake stack |
| **Zero-dependency core + optional Studio UI** | Core CLI uses only `pandas` (plus `defusedxml` planned in Phase 5); full-stack UI adds FastAPI/React/Three.js | Keeps air-gapped CLI deployments tiny while offering a rich interactive workbench for reviewers |

---

## 4. Production Deployment Modes

SafetyLens supports three deployment modes from the same deterministic engine:

1. **CLI / Batch Pipeline (`main.py` / `safetylens` package entry point):**  
   Integrate `check --strict`, `batch`, `readiness`, `eval`, `stress`, `feedback`, and `health` directly into local scripts or CI gates. Exit code `2` blocks `HOLD_BEFORE_LOCK` cases automatically.
2. **Self-Hosted Full-Stack App (FastAPI + Docker):**  
   Run `uvicorn api.server:app` (or the multi-stage `Dockerfile` + `docker-compose.yml` added in Phase 5) to expose the REST API and serve the compiled React 19 + Three.js 3D Studio from one container with zero external cloud dependencies.
3. **Static GitHub Pages 3D Studio (Zero Backend):**  
   `scripts/export_static_data.py` pre-renders real engine JSON/CSV snapshots consumed by `frontend/dist` via `.github/workflows/pages.yml` — letting anyone explore the 3D Risk Universe, dossiers, and feedback loop (in `localStorage`) directly in a browser.

---

## 5. Honest Boundaries & Path to Regulated Production

SafetyLens explicitly documents what it is **not**:

- Not validated under **21 CFR Part 11**, **EU GMP Annex 11**, or **GxP** computerized-system validation.
- Bundled lexicons are configurable prototypes, **not** licensed MedDRA, WHODrug, or full UCUM terminology servers.
- Local JSONL feedback lacks electronic signatures, RBAC, and immutable enterprise audit infrastructure.
- Synthetic benchmark scores (`1.000` F1 on hand-authored cases) verify rule logic and hard-negative guards — **not** external clinical generalization.

For the full production mapping table, see [TECH_STACK.md](TECH_STACK.md). For regulatory framing (EMA GVP Module VI, FDA 21 CFR 314.80/600.80, CIOMS Working Group XIV), see [LIMITATIONS_AND_GOVERNANCE.md](LIMITATIONS_AND_GOVERNANCE.md).
