# Changelog

## 0.4.0 — 2026-12-19

Frontend-only enterprise UX & 3D studio overhaul (backend API unchanged):

- Added dual enterprise theme (**Midnight Pro** ↔ **Clinical Daylight**) persisted in `localStorage`, refined glass surfaces, custom scrollbars, and sticky headers.
- Added **6-step interactive Guided Walkthrough**, first-visit welcome banner, plain-English glossary for `C1–C15` and uncertainty tags, and contextual `(i)` `InfoTip` popovers across metrics, KPIs, badges, and rules.
- Upgraded **3D Case Risk Universe** (`RiskUniverse3D.tsx`) with camera fly-to presets, status-filter dimming, animated energy pulses on cross-case arcs, fullscreen toggle, and theme sync.
- Added **3D Benchmark Prism City** (`EvalMetrics3D.tsx`) for `C1–C15` metrics and **Live 3D Risk Beacon** (`MiniRiskBeacon3D.tsx`) inside the Live Analyzer.
- Overhauled **Review Queue** (Split Inbox ⇄ Cards, triage progress bar, review-state tabs, sorting, inline reviewer notes, 5-step vertical stepper, `J`/`K`/`C`/`D`/`F` shortcuts), **Live Analyzer** (Visual Guided Form Builder + 4 presets + JSON/XML mode), **Cases Directory** (Portfolio Card Grid ⇄ Sortable Table with radial Consistency rings), **Rule Health & Eval** (smoke-detector analogies, precision cards, 100-dot low-prevalence waffle matrix), and **Import / Export Data Hub** modal.

## 0.3.0 — 2026-12-19

- Added full-stack **SafetyLens Studio** web app: **FastAPI REST backend** (`api/server.py`) + **React 19 / TypeScript / Vite / Tailwind CSS / Three.js** frontend (`frontend/`).
- Added interactive **3D Case Risk Universe** (`RiskUniverse3D.tsx`) mapping `Completeness × Consistency × Risk Depth` with WebGL `OrbitControls`, glowing `HOLD_BEFORE_LOCK` rings, translucent *"Complete but Inconsistent"* danger slab, and curved cross-case links (`C9`, `C10`, `C14`).
- Added **Slide-Over Side-by-Side Evidence Inspector**, **Live Drag-and-Drop JSON / ICH E2B(R3) XML Analyzer**, server-persisted **Human-in-the-Loop Feedback & Rule-Health Dashboard**, and **Live Adversarial Stress Test Runner**.
- Added FastAPI integration tests (`tests/test_api.py`), bringing total automated tests to **`65` passing**.

## 0.2.0 — 2026-12-19

- Added read-only **ICH E2B(R3)-style XML ingestion** (`safetylens/e2b_loader.py`) with UCUM dosing-interval conversion (`0.5 d` → `twice daily`, `8 h` → `three times daily`) and sample XML (`data/e2b_samples/sample_e2b_r3_icsr.xml`).
- Added **orthogonal Completeness × Consistency pre-lock readiness gate** (`safetylens/readiness.py`, `main.py readiness`, `--strict` exit code `2`) demonstrating well-documented cases (`1.00` completeness) that still hold before lock.
- Added **adversarial perturbation stress testing & 10% low-prevalence alert-burden simulation** (`safetylens/stress_test.py`, `main.py stress`), exposing real whitespace/OCR gaps and fixing PDF/email repeated-whitespace normalization across checks (eliminating a double-space `C5` negation bypass!).
- Upgraded interactive HTML workbench (`safetylens/html_report.py`) with an inline SVG **Completeness vs. Consistency Quadrant**, readiness status badges, and highlighted evidence quotes.
- Reduced mean latency to **`3.35 ms/case`** (`p95 6.13 ms`); expanded `pytest` suite to **`61` passing tests**.

## 0.1.0 — 2026-12-19

Initial public release of **SafetyLens**:

- Deterministic parsing utilities for clinical units (`Decimal`, Unicode `µg`/`μg`/`mcg`), dates (ISO, DMY/MDY ambiguity, partial dates), dosing frequency / compound regimens, and ConText-style negation & temporality scoping.
- Fifteen ICH E2B(R3)-aligned consistency checks (`C1–C15`) covering strength, dates/timelines, frequency, daily-dose math, hospitalisation seriousness, outcome conflicts, stale product names, uncoded symptoms, dechallenge/peer causality, label effective-date/jurisdiction validity, label regimen limits, partial follow-up propagation, demographic conflicts, fuzzy duplicate linkage, and source traceability.
- Strict five-part finding format with risk-based prioritization and OCR/transposition uncertainty tagging.
- Append-only human-in-the-loop feedback store (`feedback` / `health` CLI commands) with noisy-rule precision alerts.
- Zero-dependency interactive HTML reviewer workbench (`--html-out`) with inline SVG case timelines and JSONL feedback export, plus optional Streamlit workbench (`app.py`) and disabled-by-default LLM phrasing hook.
- Synthetic 25-case benchmark, evaluation harness generating `docs/EVALUATION.md`, and GitHub Actions CI.
