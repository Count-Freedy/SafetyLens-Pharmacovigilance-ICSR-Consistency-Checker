# SafetyLens Studio — Visual & Interactive Showcase

> **Note on GitHub rendering:** GitHub strips live WebGL `<canvas>` / JavaScript inside `.md` files for security. Below you'll find **3D isometric vector visuals**, **interactive Mermaid diagrams**, and **expandable `<details>` walkthroughs** right on GitHub — plus instructions to launch the **real Three.js 3D WebGL Studio** locally or open the **standalone HTML Review Workbench** on GitHub Pages.

---

## 1. 3D Case Risk Universe (Isometric Preview)

![SafetyLens 3D Case Risk Universe](./assets/risk-universe-3d.svg)

**Why three dimensions?**
- **X-axis (`Completeness`, `0.0 → 1.0`):** Are mandatory fields filled in? *(Standard database checks stop here.)*
- **Y-axis (`Consistency`, `0 → 100`):** Do structured fields, written narrative, source letters, follow-ups, labels, and peer cases agree with each other?
- **Z-axis (`Risk Depth`, `0 → 100`):** Potential patient-safety and regulatory impact of the worst finding.
- **Crimson Danger Slab & Octahedron Nodes:** Cases that look **100% complete** on paper yet contain a **critical hidden contradiction** (`ICSR-103`, `ICSR-110`).
- **Curved Arcs:** Link related cases automatically — ember orange for fuzzy duplicates (`C14`), graphite/stone for label-version conflicts (`C10`), amber for peer causality comparison (`C9`).

*Locally in SafetyLens Studio (`http://127.0.0.1:8000`), this renders in live **Three.js WebGL** with drag-to-orbit, scroll-to-zoom, camera fly-to presets, animated energy pulses traveling along cross-case arcs, filter dimming, and click-to-inspect dossiers.*

---

## 2. 3D Benchmark Prism City & Stress Test

![SafetyLens 3D Benchmark Prism City and Stress Test](./assets/benchmark-prism-3d.svg)

| Noise Channel | Cases | TP | FP | FN | Precision | Recall | F1 | Real-World Takeaway |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `baseline` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | Clean reference baseline |
| `uk_us_spelling` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | Handles UK ↔ US terms seamlessly |
| `frequency_paraphrase` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | `twice daily` ↔ `q12h` ↔ `every 24h` ↔ `TID` |
| `casing_whitespace` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | **1.000** | Fixed a real double-space `C5` negation bypass (was `0.849` F1!) |
| `ocr_corruption` | 25 | 17 | 0 | 1 | 1.000 | 0.944 | **0.971** | Honest drop on `5 mq` / `5O mg` — OCR warnings stay enabled |

---

## 3. Interactive Walkthrough (Click Any Section to Expand)

<details>
<summary><strong>Step 1 — What is an ICSR? (Zero-Jargon Explanation)</strong></summary>

Think of an **Individual Case Safety Report (ICSR)** like a pilot's safety incident report for medicine:
- **Structured fields** are checkboxes and dropdowns (drug strength `50 mg`, hospitalised `false`, outcome `recovered`).
- **Clinical narrative & source letters** are the written story (*"Took one 5 mg tablet; hospitalised 2 days; not fully resolved"*).
- **Follow-ups** are later emails/corrections (*"Correction: it was Product F, not Product G"*).

Normal validation checks confirm each box is filled in and properly formatted. **SafetyLens reads every part together before the case is locked** — surfacing calm, evidence-backed questions for qualified human reviewers without ever auto-editing data.

</details>

<details>
<summary><strong>Step 2 — The Completeness vs. Consistency Paradox (Live Case Proof)</strong></summary>

| Case | Structured Completeness | Consistency Score | Pre-Lock Gate | Why Standard Checks Miss It |
| :--- | ---: | ---: | :--- | :--- |
| **`CLN-001`** | `1.00` (Well Doc.) | `100 / 100` | `READY_TO_LOCK` | All fields, narrative & source agree (negated admission ignored) |
| **`ICSR-103`** | **`1.00` (Well Doc.)** | **`3 / 100`** | **`HOLD_BEFORE_LOCK`** | Flag says `Not Hospitalised` & `Recovered`; discharge note says admitted 2 days & `not fully resolved` (`C5`, `C6`) |
| **`ICSR-110`** | **`1.00` (Well Doc.)** | **`20 / 100`** | **`HOLD_BEFORE_LOCK`** | Follow-up email had 4 new facts; only outcome was updated (`C12`) |
| **`ICSR-101`** | `0.70` | `15 / 100` | **`HOLD_BEFORE_LOCK`** | `50 mg` vs `5 mg` tablet (`10×` OCR shift hypothesis `C1`), cascading above `20 mg` label max (`C11`) |

</details>

<details>
<summary><strong>Step 3 — Sample Five-Part Finding (Exact Output on <code>ICSR-101</code>)</strong></summary>

```text
[CRITICAL | Score 80/100] C1 — Case ICSR-101 (#f1ef7a326071)
  1. What was found:         Suspect product 'Product A' strength is recorded as 50 mg, while text states '5 mg' (5 mg).
  2. Why it was flagged:     Both values are valid standalone strengths so format checks pass, but they conflict and can distort calculated exposure and causality assessment.
  3. Where the evidence is:  Case field suspect_product.strength (v1) vs Source DOC-101 (reporter follow-up letter, 2026-03-14, p.2): "She takes one 5 mg Product A tablet each morning, started 02 Mar 2026."
  4. What remains uncertain: The source passage is evidence to investigate, not necessarily authoritative (a later correction or titration may apply). Values differ by exactly 10x (50 mg vs 5 mg), which is consistent with a decimal/zero-drop or OCR error.
  5. What needs review:      Confirm the actual strength of Product A and whether derived daily dose, narrative, and clinical assessment require updating.
  Tags: possible_ocr_zero_shift
```

</details>

<details>
<summary><strong>Step 4 — Smoke-Detector Guide to Evaluation Metrics</strong></summary>

| Metric | Plain-English Meaning | Smoke-Detector Analogy |
| :--- | :--- | :--- |
| **Precision** | Out of every alarm raised, how many were real issues? | Fewer false alarms caused by burnt toast |
| **Recall** | Out of all real issues present, how many did we catch? | Never sleeping through an actual fire |
| **F1 Score** | Balanced single score combining Precision & Recall equally | Overall detector quality |
| **F2 Score** | Weights Recall **2× higher** than Precision | Prioritizes catching serious safety issues first |
| **FPR (`0.0%`)** | Clean cases falsely flagged by mistake | Zero false alarms on quiet days |
| **`ms/case` (`3.35 ms`)** | Time to run all 15 checks on one complete report | Scans ~300 cases per second with zero slowdown |

</details>

<details>
<summary><strong>Step 5 — Real ICH E2B(R3) XML Ingestion Example</strong></summary>

SafetyLens reads `data/e2b_samples/sample_e2b_r3_icsr.xml` directly using `defusedxml` (with explicit `<!DOCTYPE` / `<!ENTITY` rejection) — converting UCUM interval `<G.k.4.r.2>0.5</G.k.4.r.2><G.k.4.r.3>d</G.k.4.r.3>` into `"twice daily"` and mapping `<E.i.3.2c>false</E.i.3.2c>` and `<E.i.7>1</E.i.7>`:

```bash
python main.py check data/e2b_samples/sample_e2b_r3_icsr.xml --strict
# Output: C5 (CRITICAL), C1 (CRITICAL, 10x OCR tag), C11 (HIGH), C4 (HIGH), C6 (HIGH)
# Pre-Lock Readiness: HOLD_BEFORE_LOCK | Completeness: 1.00 | Consistency: 0/100
# Exit code: 2 (blocks automated lock gate!)
```

</details>

---

## 4. End-to-End Platform Workflow

```mermaid
flowchart LR
    U["Safety Reviewer / QA"] --> IN["Case Input\nJSON · ICH E2B(R3) XML · Guided Form"]
    IN --> ENG["SafetyLens Engine\n~3.35 ms/case · Offline & Read-Only"]
    ENG --> GATE{"Pre-Lock Gate"}
    GATE -- "Risk ≥ 80" --> H["HOLD_BEFORE_LOCK\n(Exit code 2 under --strict)"]
    GATE -- "Risk 35–79" --> R["REVIEW_RECOMMENDED"]
    GATE -- "0 Findings" --> OK["READY_TO_LOCK"]
    H & R --> UI["3D Studio / Split Triage Inbox\n5-Part Briefing + Timeline"]
    UI --> FB["Confirm / Dismiss / Follow-Up\nJSONL Audit Log"]
    FB --> HL["Live Rule Health\nPrecision & Tune Alerts"]
```

---

## 5. Run the Live Interactive Apps

| Mode | Command | Best For |
| :--- | :--- | :--- |
| **Full-Stack 3D Studio** | `cd frontend && npm install && npm run build && cd ..` then `python -m uvicorn api.server:app --port 8000` | Full Three.js 3D Risk Universe, 3D Prism City, Guided Form Builder, Split Inbox, live persistence |
| **Standalone HTML Workbench** | `python main.py batch --html-out reports/review.html` | Zero-server, zero-Node single file shareable by email or GitHub Pages |
| **CLI Pre-Lock Gate** | `python main.py check <file.json\|.xml> --strict` | Automated CI/CD pipelines & batch scripting |
| **Streamlit Workbench** | `pip install streamlit && streamlit run app.py` | Quick Python-native interactive dashboard |

---

← Back to [README.md](../README.md) · See [EVALUATION.md](./EVALUATION.md) for raw generated tables.
