# SafetyLens

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![Offline Core](https://img.shields.io/badge/API%20Key-Not%20Required-0ea5e9)
![Tests](https://img.shields.io/badge/Tests-57%20passed-22c55e)

**SafetyLens** is a read-only, pre-lock **Individual Case Safety Report (ICSR) quality review engine** for pharmacovigilance. It inspects structured fields, clinical narratives, follow-up correspondence, supporting source documents, reference labels, and comparable cases *before* a case is locked — surfacing explainable, evidence-linked review questions without auto-modifying case data.

> **Core design principle:** A value can pass every format and mandatory-field validation rule and still contradict the rest of the case. SafetyLens checks **100% of cases** deterministically, highlights uncertainty (such as 10× OCR/zero-drop ratios, digit transpositions, partial dates, and DMY/MDY ambiguity), and keeps qualified human reviewers in control.

---

## Key Features

- **15 ICH E2B(R3)-aligned consistency checks (`C1–C15`)** spanning strength, onset dates & timelines, dosing frequency, `Decimal` daily-dose arithmetic, hospitalisation seriousness (with ConText-style negation & history scoping), outcome conflicts, stale product names after corrections, uncoded reported symptoms, dechallenge & peer causality, label effective-date/jurisdiction validity, label regimen limits, partial follow-up propagation, demographic conflicts, fuzzy duplicate linkage, and source traceability.
- **Strict five-part finding format:** Every finding separates *What was found*, *Why it was flagged*, *Where the evidence is*, *What remains uncertain*, and *What needs review*.
- **Zero database slowdown & offline reproducibility:** Runs in **~5.4 ms/case** (p95 **11.9 ms/case**) with zero external API keys, zero network calls, and zero case-data mutations.
- **Configuration-driven:** All paths, lexicons, tolerances, risk weights, and feedback thresholds live in [`config.toml`](config.toml).
- **Interactive pre-lock reviewer workbench:** Generates a self-contained HTML report (`--html-out`) with inline SVG case timelines, live filters, and Confirm / Dismiss / Needs Follow-Up dispositions exportable to JSONL — plus an optional Streamlit UI (`app.py`).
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

# Check a single case
python main.py check data/cases/case_01_strength_mismatch.json

# Run full batch + generate interactive HTML workbench, JSON, and CSV
python main.py batch --html-out reports/review.html --json-out reports/findings.json --csv-out reports/findings.csv

# Run evaluation benchmark & regenerate docs/EVALUATION.md
python main.py eval --write-doc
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

Measured via `python main.py eval --write-doc` on the 25-case synthetic benchmark (`50` repeated batch runs; full breakdown in [docs/EVALUATION.md](docs/EVALUATION.md)):

| Metric | Value |
| :--- | :--- |
| Cases / planted `(case × check)` pairs | `25` cases / `18` pairs |
| Clean & hard-negative FPR | **`0.0%`** (`0 / 9` negative cases) |
| Micro Precision / Recall / F1 / F2 | `1.000 / 1.000 / 1.000 / 1.000` |
| Mean / p95 latency | **`5.423 ms/case`** / **`11.900 ms/case`** |
| Test suite (`pytest`) | **`57 passed`** (parsers, clean-zero baselines, hard negatives, paraphrased hold-outs, feedback loop, HTML export) |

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
