<div align="center">

![SafetyLens Studio Hero Banner](docs/assets/hero-banner.svg)

<p>
  <a href="docs/SHOWCASE.md"><img src="https://img.shields.io/badge/✨_Visual_Showcase-3D_Previews_%26_Tour-0ea5e9?style=for-the-badge" alt="Visual Showcase"/></a>
  <a href="https://count-freedy.github.io/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker/"><img src="https://img.shields.io/badge/▶_Interactive_Workbench-GitHub_Pages-10b981?style=for-the-badge" alt="Interactive Workbench"/></a>
  <a href="docs/EVALUATION.md"><img src="https://img.shields.io/badge/Evaluation-Full_Metrics_%26_Stress-6366f1?style=for-the-badge" alt="Evaluation"/></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white" alt="Python 3.11+"/>
  <img src="https://img.shields.io/badge/Frontend-React_19_%2B_TS_%2B_Three.js-06b6d4?logo=react&logoColor=white" alt="React + Three.js"/>
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI"/>
  <img src="https://img.shields.io/badge/Tests-88%20passed-22c55e" alt="88 Tests Passed"/>
  <img src="https://img.shields.io/badge/API%20Key-Not%20Required-0ea5e9" alt="Offline Core"/>
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License"/>
</p>

<p>
  <strong>Read-only, pre-lock Individual Case Safety Report (ICSR) quality review engine &amp; full-stack 3D Studio.</strong><br/>
  Catches hidden contradictions across structured database fields, clinical narratives, source letters, follow-ups, reference labels, and peer cases — <em>before</em> a case is locked and submitted.
</p>

</div>

> **New to pharmacovigilance or unfamiliar with ICSR terms?** Start with the **[60-Second Plain-English Guide](docs/PLAIN_ENGLISH_GUIDE.md)** — zero jargon.

---

> **Live 3D Studio on GitHub Pages:** Click **Interactive Workbench** above to explore the live **SafetyLens 3D Studio** static deployment — built automatically with static data snapshots (`scripts/`) via [`.github/workflows/pages.yml`](.github/workflows/pages.yml) (zero backend required). *(Forking this repo? Enable **Settings → Pages → Source: GitHub Actions** once to publish your own copy.)*

## Why SafetyLens?

Standard safety-database validation checks only answer *"Is every required field filled in and formatted properly?"* — so **`50 mg`**, **`Once daily`**, **`Not hospitalised`**, and **`Recovered`** all pass individually even when the attached doctor's letter says **`5 mg tablet`**, **`twice daily`**, **`hospitalised 2 days`**, and **`not fully resolved`**.

SafetyLens checks **100% of cases** deterministically in **~3.35 ms/case** (no sampling delay, no LLM hallucinations, no database slowdown, zero autonomous edits) and emits calm, traceable **five-part review briefings** that keep qualified human reviewers in control.

<details>
<summary><strong>New to ICSRs / Pharmacovigilance? Click for a 30-second plain-English overview</strong></summary>

- An **ICSR (Individual Case Safety Report)** records a suspected adverse reaction to a medicine — mixing structured checkboxes (`age`, `dose`, `outcome`) with free-text stories (narrative, discharge letters, emails).
- **Completeness ≠ Consistency:** A case can have *every single field filled in* (`100%` complete) and still contradict its own attached source document (`3 / 100` consistent).
- **Human-in-the-loop:** Source passages are treated as *evidence to investigate*, not automatic truth. Reviewers click **Confirm**, **Dismiss**, or **Needs Follow-Up**, logging feedback to measure rule precision over time.

</details>

---

## Visual Showcase

### 3D Case Risk Universe (Live Three.js in Studio · Isometric Preview Below)

[![3D Case Risk Universe](docs/assets/risk-universe-3d.svg)](docs/SHOWCASE.md)

### 3D Benchmark Prism City (`C1–C15`) & Adversarial Stress Test

[![3D Benchmark Prism City and Stress Test](docs/assets/benchmark-prism-3d.svg)](docs/SHOWCASE.md)

> Explore full interactive walkthroughs, exact five-part dossiers, and E2B XML demos in **[docs/SHOWCASE.md](docs/SHOWCASE.md)**.

---

## Platform Capabilities

| Layer | Feature Highlights |
| :--- | :--- |
| **Deterministic Engine (`C1–C15`)** | Strength (`C1`), onset/timeline (`C2`), frequency (`C3`), `Decimal` daily-dose math (`C4`), hospitalisation w/ negation & history scope (`C5`), outcome conflict (`C6`), stale product after correction (`C7`), uncoded reported symptoms (`C8`), dechallenge & peer causality (`C9`), label effective-date/jurisdiction validity (`C10`), label regimen/indication limits (`C11`), partial follow-up propagation (`C12`), demographic conflicts & digit swaps (`C13`), fuzzy duplicate linkage (`C14`), and source traceability (`C15`). |
| **Five-Part Findings Contract** | Every finding strictly separates: *(1) What was found · (2) Why flagged · (3) Where the evidence is · (4) What remains uncertain · (5) Question for the reviewer*. |
| **Uncertainty & OCR Heuristics** | Automatically tags `10×`/`100×` zero-drop ratios (`50 mg` vs `5 mg`), adjacent-digit transpositions (`54` ↔ `45`, `12` ↔ `21`), partial dates (`"12 May"`), and DMY/MDY numeric ambiguity. |
| **Native ICH E2B(R3) XML** | Parses E2B(R3)-tagged XML directly (`safetylens/e2b_loader.py`) with UCUM dosing-interval conversion (`0.5 d` → `twice daily`, `8 h` → `three times daily`). |
| **Pre-Lock Readiness Gate** | Orthogonal vigiGrade-inspired **Completeness (`0.0–1.0`)** × **Consistency (`0–100`)** score classifies every case into `READY_TO_LOCK`, `REVIEW_RECOMMENDED`, or `HOLD_BEFORE_LOCK` (`--strict` returns exit code `2`). |
| **Full-Stack 3D Studio** | FastAPI + React 19 + TypeScript + Vite 6 + Tailwind v4 + **Three.js** (`Obsidian Pro` ↔ `Editorial Ivory` theme toggle, Aperture Shield logo, `Ctrl+K` Command Palette, physics dot field, **3D Risk Universe** w/ distinct status geometry & Spread/Flow controls, **3D Benchmark Prism City** w/ TP/Stress/F2 toggle, **Live 3D Risk Beacon**, Split Triage Inbox w/ `J/K/C/D/F` shortcuts, Unified Guided Form & E2B XML Sandbox, Portfolio Cases Directory, 100-dot Waffle Matrix, and Import/Export Data Hub). |
| **Closed-Loop Feedback & CI** | Append-only JSONL disposition store (`feedback` / `health` CLI) flagging noisy rules below threshold; optional disabled-by-default LLM phrasing hook (`safetylens/llm_hook.py`); dual Python + Frontend GitHub Actions CI. |

---

## Architecture

```mermaid
flowchart LR
    C["Case Inputs\nJSON · ICH E2B(R3) XML\nGuided Form"] --> P["Deterministic Parsers\nDecimal units · dates · freq · ConText"]
    L["Reference Labels\nversion · jurisdiction · dates"] --> R["Check Registry\n(C1–C15)"]
    CFG["config.toml\npaths · lexicons · weights"] --> P & R
    P --> R --> S["Risk Scoring · Readiness Gate\n& OCR / Transposition Tags"]
    S --> API["FastAPI REST API\n& CLI Exports"]
    API --> UI["React + Three.js 3D Studio\nHTML Workbench · CSV / JSON"]
    UI --> FB["HITL Feedback JSONL\n& Live Rule Health"]
```

---

## Evaluation, Test Results & Honest Limits

Measured via `python main.py eval --write-doc` (`50` repeated batch runs) and `python main.py stress` (full breakdown in [docs/EVALUATION.md](docs/EVALUATION.md)):

### Core Benchmark & Performance

| Metric | Measured Result | What It Means |
| :--- | :--- | :--- |
| Automated test suite (`pytest`) | **`88 passed`** | Parsers, clean-zero baselines, hard negatives, paraphrased hold-outs, E2B XML & XXE security, FastAPI hardening, readiness gate, stress tests, HTML export, and CLI smoke tests |
| Frontend build (`tsc -b && vite build`) | **0 errors · 0 vulnerabilities** | Strict TypeScript + production Vite bundle (`React 19`, `Tailwind v4`, `Three.js`) |
| Benchmark cases / planted pairs | `25` cases / `18` `(case × check)` pairs | Covers clean baselines, consistency defects, hard negatives, and edge cases |
| Clean & hard-negative FPR | **`0.0%`** (`0 / 9` cases) | Zero false alarms on clean baselines, negated/historical hospitalisations, `500 µg = 0.5 mg`, DMY/partial dates, and valid US vs EU label versions |
| Micro / Macro P / R / F1 / F2 | **`1.000 / 1.000 / 1.000 / 1.000`** | Exact functional verification across all 15 rules *(see template-leakage note below)* |
| Mean / p95 processing latency | **`3.346 ms/case`** / **`6.132 ms/case`** | **~299 cases/sec** (>3× faster than initial `11.07 ms/case` after regex caching & precomputed fast-rejects) |

### Adversarial Stress Test & Low-Prevalence Simulation

| Channel / Simulation | TP | FP | FN | Precision | Recall | F1 | Notes |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `baseline` | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | Unmodified 25-case benchmark |
| `uk_us_spelling` | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | `hospitalisation↔hospitalization`, `diarrhoea↔diarrhea`, etc. |
| `frequency_paraphrase` | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | `twice daily→q12h`, `once daily→every 24 hours`, `TID` |
| `casing_whitespace` | 18 | 0 | 0 | 1.000 | 1.000 | **1.000** | Fixed a real double-space `C5` negation bypass (previously `0.849` F1!) |
| `ocr_corruption` | 17 | 0 | 1 | 1.000 | 0.944 | **0.971** | Honest drop on `5 mq` / `5O mg` — motivates OCR uncertainty warnings |
| Low-prevalence (`100` cases, `10%` defects) | 10 | 0 | 0 | 1.000 | 1.000 | 1.000 | **`0.0%` FPR** across 90 clean cases |

> **Completeness ≠ Consistency proof (`python main.py readiness`):** On the benchmark batch, **`ICSR-103`** (`C5`, `C6`) and **`ICSR-110`** (`C12`) both achieve **`1.00` Completeness (`well_documented=True`)**, yet SafetyLens holds both before lock (**Consistency `3/100`** and **`20/100`**, **`HOLD_BEFORE_LOCK`**).

> **Validity note:** Perfect synthetic benchmark scores verify deterministic logic and hard-negative guardrails — *not* production accuracy on real-world noisy multi-patient narratives. See [docs/LIMITATIONS_AND_GOVERNANCE.md](docs/LIMITATIONS_AND_GOVERNANCE.md) for template-leakage and governance caveats.

---

## Quickstart

### 1. Clone & Install Backend

```bash
git clone https://github.com/Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker.git
cd SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker
pip install -r requirements.txt
```

### 2. Launch Full-Stack 3D SafetyLens Studio *(Recommended)*

```bash
cd frontend && npm install && npm run build && cd ..
python -m uvicorn api.server:app --host 127.0.0.1 --port 8000
# Open http://127.0.0.1:8000
```

### 3. CLI Workflows (Pre-Lock Gate, Exports, Eval & Feedback)

```bash
# Run full test suite (88 tests)
python -m pytest -v

# Check a single JSON or ICH E2B(R3) XML (--strict exits 2 on HOLD_BEFORE_LOCK)
python main.py check data/cases/case_01_strength_mismatch.json
python main.py check data/e2b_samples/sample_e2b_r3_icsr.xml --strict

# Print Completeness x Consistency readiness matrix
python main.py readiness

# Batch run + standalone HTML workbench + JSON + CSV
python main.py batch --html-out reports/review.html --json-out reports/findings.json --csv-out reports/findings.csv

# Regenerate evaluation report & stress test
python main.py eval --write-doc
python main.py stress

# Record human feedback & inspect per-rule precision health
python main.py feedback --case-id ICSR-101 --check-id C1 --finding-hash f1ef7a326071 --decision confirmed
python main.py health
```

*(Optional standalone Streamlit UI: `pip install streamlit && streamlit run app.py`.)*

### 4. Production Self-Hosting (`pip install .` & Docker)

```bash
# Option A: Install CLI entry point (`safetylens`) locally
pip install .
safetylens check data/e2b_samples/sample_e2b_r3_icsr.xml --strict

# Option B: One-command non-root Docker self-hosting (UI + hardened FastAPI)
docker compose up --build
# Open http://127.0.0.1:8000 (health probe: /api/health, readiness: /api/ready)
```

---

## Repository Structure

```text
├── config.toml                   # All paths, lexicons, tolerances, risk weights & thresholds
├── main.py                       # CLI entry point (check, batch, readiness, eval, stress, feedback, health)
├── app.py                        # Optional standalone Streamlit workbench
├── api/server.py                 # FastAPI REST backend + SPA static host
├── frontend/                     # React 19 + TypeScript + Vite + Tailwind v4 + Three.js 3D Studio
├── safetylens/                   # Deterministic parsers, C1–C15 checks, readiness, stress tests, reporting
├── scripts/                      # Static data snapshot export script for GitHub Pages deployment
├── data/
│   ├── cases/                    # 25 synthetic benchmark cases + ground-truth manifest.json
│   ├── labels/                   # Illustrative versioned reference labels (EU/US)
│   └── e2b_samples/              # Sample ICH E2B(R3)-tagged XML case
├── tests/                        # 88 pytest unit, clean-baseline, hold-out, stress, security, and API tests
├── docs/                         # SHOWCASE.md, assets/, ARCHITECTURE, TECH_STACK, CHECKS, EVALUATION, GOVERNANCE
└── .github/workflows/            # ci.yml (Python + Frontend build) & pages.yml (GitHub Pages 3D Studio deployment)
```

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| [docs/PLAIN_ENGLISH_GUIDE.md](docs/PLAIN_ENGLISH_GUIDE.md) | 60-second zero-jargon introduction (*Checklist Form vs. Doctor's Note*) |
| [docs/PROBLEM_AND_SOLUTION.md](docs/PROBLEM_AND_SOLUTION.md) | Problem statement, engineering trade-offs, deployment modes & boundaries |
| [docs/TEST_CASES_CATALOG.md](docs/TEST_CASES_CATALOG.md) | Verifiable catalog of all 25 benchmark cases, E2B XML, and 88 tests |
| [docs/SHOWCASE.md](docs/SHOWCASE.md) | 3D isometric previews, interactive `<details>` tour, live sample outputs |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System flow, module boundaries, data contracts, design invariants |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | Tech stack, non-dependencies, and production upgrade mapping |
| [docs/CHECKS_REFERENCE.md](docs/CHECKS_REFERENCE.md) | Full `C1–C15` catalog, ICH E2B(R3) field anchors, risk scoring |
| [docs/EVALUATION.md](docs/EVALUATION.md) | Auto-generated metrics, bucket accuracy, latency, and stress tests |
| [docs/LIMITATIONS_AND_GOVERNANCE.md](docs/LIMITATIONS_AND_GOVERNANCE.md) | Human-in-the-loop guarantees, regulatory alignment, known limits |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to add a new check and clean-baseline test |
| [CHANGELOG.md](CHANGELOG.md) | Versioned release history |

---

## License

MIT — see [LICENSE](LICENSE). All included cases, labels, and XML samples are purely synthetic illustrative data. Not a validated GxP system.
