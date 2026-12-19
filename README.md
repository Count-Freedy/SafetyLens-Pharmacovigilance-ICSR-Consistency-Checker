# SafetyLens

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![Offline Core](https://img.shields.io/badge/API%20Key-Not%20Required-0ea5e9)
![Tests](https://img.shields.io/badge/Tests-65%20passed-22c55e)
![Full-Stack](https://img.shields.io/badge/Studio-FastAPI%20%2B%20React%20%2B%20Three.js-38bdf8)

**SafetyLens** is a read-only, pre-lock **Individual Case Safety Report (ICSR) quality review engine** for pharmacovigilance. It inspects structured fields, clinical narratives, follow-up correspondence, supporting source documents, reference labels, and comparable cases *before* a case is locked — surfacing explainable, evidence-linked review questions without auto-modifying case data.

> **Core design principle:** A value can pass every format and mandatory-field validation rule and still contradict the rest of the case. SafetyLens checks **100% of cases** deterministically, highlights uncertainty (such as 10× OCR/zero-drop ratios, digit transpositions, partial dates, and DMY/MDY ambiguity), and keeps qualified human reviewers in control.

---

## Key Features

- **15 ICH E2B(R3)-aligned consistency checks (`C1–C15`)** spanning strength, onset dates & timelines, dosing frequency, `Decimal` daily-dose arithmetic, hospitalisation seriousness (with ConText-style negation & history scoping), outcome conflicts, stale product names after corrections, uncoded reported symptoms, dechallenge & peer causality, label effective-date/jurisdiction validity, label regimen limits, partial follow-up propagation, demographic conflicts, fuzzy duplicate linkage, and source traceability.
- **Strict five-part finding format:** Every finding separates *What was found*, *Why it was flagged*, *Where the evidence is*, *What remains uncertain*, and *What needs review*.
- **Zero database slowdown & offline reproducibility:** Runs in **~3.3 ms/case** (p95 **6.1 ms/case**) with zero external API keys, zero network calls, and zero case-data mutations.
- **Native ICH E2B(R3)-style XML ingestion:** Check JSON snapshots *or* E2B(R3)-tagged XML exports (`data/e2b_samples/sample_e2b_r3_icsr.xml`), including UCUM dosing-interval conversion (`0.5 d` → `twice daily`, `8 h` → `three times daily`).
- **Orthogonal Completeness × Consistency Readiness Gate:** Pairs a vigiGrade-inspired completeness score (`0.0–1.0`) with a consistency score (`0–100`) to classify each case as `READY_TO_LOCK`, `REVIEW_RECOMMENDED`, or `HOLD_BEFORE_LOCK` — with a `--strict` CLI exit code (`2`) for automated pre-lock gates.
- **Adversarial stress testing & low-prevalence simulation:** Built-in noise-channel suite (`python main.py stress`) testing UK↔US spelling, frequency paraphrasing, ALL-CAPS/double-space PDF noise, OCR corruption (`0→O`, `g→q`, `l→1`), and a 100-case 10%-error-rate batch.
- **Configuration-driven:** All paths, lexicons, tolerances, risk weights, readiness penalties, and feedback thresholds live in [`config.toml`](config.toml).
- **Full-stack SafetyLens Studio (React + TypeScript + Three.js + FastAPI):** Interactive command center featuring a **3D WebGL Case Risk Universe** (`Completeness × Consistency × Risk Depth` with cross-case relationship arcs and a *"Complete but Inconsistent"* danger slab), **Side-by-Side Evidence Inspector**, **Live JSON / E2B(R3) XML Analyzer**, **server-persisted HITL Rule-Health Dashboard**, and **Live Adversarial Stress Test Runner**.
- **Interactive pre-lock HTML report (offline fallback):** Self-contained HTML report (`--html-out`) with an inline SVG **Completeness vs. Consistency Quadrant**, per-case SVG timelines, and JSONL feedback export — plus an optional Streamlit UI (`app.py`).
- **Closed-loop continuous improvement:** Logs reviewer dispositions to JSONL and flags noisy rules whose observed precision drops below threshold (`python main.py health`).
- **Optional LLM extension boundary:** Disabled by default (`safetylens/llm_hook.py`); core detection, math, and evidence quotes remain strictly deterministic.

---

## Architecture

```mermaid
flowchart LR
    C["Case JSON\n(structured + narrative\n+ sources + follow-ups)"] --> P["Deterministic Parsers\n(units · dates · freq · ConText)"]
    L["Reference Labels\n(version · jurisdiction · dates)"] --> R["Check Registry\n(C1–C15)"]
    CFG["config.toml"] --> P
    CFG --> R
    P --> R --> S["Risk Score &\nOCR / Transposition Tags"]
    S --> O["Five-Part Findings\n(CLI · JSON · CSV · HTML)"]
    O --> FB["Reviewer Feedback JSONL\n& Rule-Health Precision"]
```

---

## Quickstart

```bash
git clone https://github.com/Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker.git
cd SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker
pip install -r requirements.txt

# Run tests
python -m pytest -v

# Check a single case (JSON or ICH E2B(R3) XML; --strict exits 2 on HOLD_BEFORE_LOCK)
python main.py check data/cases/case_01_strength_mismatch.json
python main.py check data/e2b_samples/sample_e2b_r3_icsr.xml --strict

# Print orthogonal Completeness x Consistency readiness gate across all cases
python main.py readiness

# Run full batch + generate interactive HTML workbench, JSON, and CSV
python main.py batch --html-out reports/review.html --json-out reports/findings.json --csv-out reports/findings.csv

# Run evaluation benchmark + adversarial stress tests & regenerate docs/EVALUATION.md
python main.py eval --write-doc
python main.py stress
```

**Full-Stack SafetyLens Studio (FastAPI + React + Three.js 3D UI):**

```bash
cd frontend && npm install && npm run build && cd ..
python -m uvicorn api.server:app --host 127.0.0.1 --port 8000
# Open http://127.0.0.1:8000
```

**Optional live Streamlit workbench:**

```bash
pip install streamlit
streamlit run app.py
```

**Log human feedback & check rule health:**

```bash
python main.py feedback --case-id ICSR-101 --check-id C1 --finding-hash f1ef7a326071 --decision confirmed
python main.py health
```

---

## Sample Five-Part Output

Running `python main.py check data/cases/case_01_strength_mismatch.json`:

```text
[CRITICAL | Score 80/100] C1 — Case ICSR-101 (#f1ef7a326071)
  1. What was found:         Suspect product 'Product A' strength is recorded as 50 mg, while text states '5 mg' (5 mg).
  2. Why it was flagged:     Both values are valid standalone strengths so format checks pass, but they conflict and can distort calculated exposure and causality assessment.
  3. Where the evidence is:  Case field suspect_product.strength (v1) vs Source DOC-101 (reporter follow-up letter, 2026-03-14, p.2): "She takes one 5 mg Product A tablet each morning, started 02 Mar 2026."
  4. What remains uncertain: The source passage is evidence to investigate, not necessarily authoritative (a later correction or titration may apply). Values differ by exactly 10x (50 mg vs 5 mg), which is consistent with a decimal/zero-drop or OCR error.
  5. What needs review:      Confirm the actual strength of Product A and whether derived daily dose, narrative, and clinical assessment require updating.
  Tags: possible_ocr_zero_shift
```

A secondary `C11` (`HIGH | 78/100`) finding also surfaces on the same case because the overstated `50 mg` daily dose exceeds the `Product A` `v1.0` reference label maximum of `20 mg/day`.

---

## Benchmark Results

Measured via `python main.py eval --write-doc` on the 25-case synthetic benchmark (`50` repeated batch runs) plus adversarial stress testing (full breakdown in [docs/EVALUATION.md](docs/EVALUATION.md)):

| Metric | Value |
| :--- | :--- |
| Cases / planted `(case × check)` pairs | `25` cases / `18` pairs |
| Clean & hard-negative FPR | **`0.0%`** (`0 / 9` negative cases) |
| Micro Precision / Recall / F1 / F2 | `1.000 / 1.000 / 1.000 / 1.000` |
| Stress: UK↔US / paraphrase / ALL-CAPS+whitespace | `1.000 / 1.000 / 1.000` F1 |
| Stress: OCR corruption (`0→O`, `g→q`, `l→1`) | **`0.971` F1** (`0.944` recall — honest drop on `5 mq`) |
| Low-prevalence (`100` cases, `10%` defects) | `TP=10, FP=0, FN=0` (`0.0%` FPR) |
| Mean / p95 latency | **`3.346 ms/case`** / **`6.132 ms/case`** |
| Test suite (`pytest`) | **`65 passed`** (parsers, clean-zero baselines, hard negatives, paraphrased hold-outs, E2B XML, readiness gate, stress tests, HTML export, FastAPI integration) |

> **Scope note:** Benchmark figures reflect deterministic rule verification on synthetic data — see [docs/LIMITATIONS_AND_GOVERNANCE.md](docs/LIMITATIONS_AND_GOVERNANCE.md) for template-leakage caveats and production requirements.

---

## Documentation

| Document | Contents |
| :--- | :--- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System flow, module layout, data contracts, and design invariants |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | Runtime stack, deliberate non-dependencies, and production upgrade path |
| [docs/CHECKS_REFERENCE.md](docs/CHECKS_REFERENCE.md) | Full `C1–C15` rule catalog, E2B(R3) mapping, and risk scoring |
| [docs/EVALUATION.md](docs/EVALUATION.md) | Generated metrics, bucket accuracy, latency, and validity threats |
| [docs/LIMITATIONS_AND_GOVERNANCE.md](docs/LIMITATIONS_AND_GOVERNANCE.md) | Human-in-the-loop guarantees, regulatory alignment, and known limits |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Guide to adding new checks and clean-baseline tests |
| [CHANGELOG.md](CHANGELOG.md) | Release history |

---

## License

MIT — see [LICENSE](LICENSE). All included cases and labels are purely synthetic dummy data.
