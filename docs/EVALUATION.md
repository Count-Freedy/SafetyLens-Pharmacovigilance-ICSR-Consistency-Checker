# Evaluation & Result Analysis

All metrics below are generated directly from running `python main.py eval --write-doc` against the synthetic benchmark in `data/cases/manifest.json`.

> **Methodological note:** This benchmark measures deterministic rule fidelity, hard-negative specificity, and per-case latency on hand-authored synthetic ICSRs. It does **not** represent real-world prevalence or external validation accuracy on production safety databases.

## Headline Summary

| Metric | Value |
| :--- | :--- |
| Total benchmark cases | 25 |
| Planted `(case × check)` discrepancies | 18 |
| Negative cases (clean + hard negatives) | 9 |
| Clean / hard-negative false-positive rate (FPR) | **0.0%** (0/9 cases) |
| Micro Precision / Recall / F1 / F2 | 1.000 / 1.000 / 1.000 / 1.000 |
| Macro Precision / Recall / F1 / F2 | 1.000 / 1.000 / 1.000 / 1.000 |
| Mean latency (`50` batch runs) | **3.346 ms/case** |
| p95 latency (`50` batch runs) | **6.132 ms/case** |

## Bucket Accuracy

| Bucket | Cases | Exact Match | Accuracy |
| :--- | ---: | ---: | ---: |
| `clean` | 5 | 5 | 100.0% |
| `consistency` | 14 | 14 | 100.0% |
| `edge_case` | 2 | 2 | 100.0% |
| `hard_negative` | 4 | 4 | 100.0% |

## Per-Check Metrics (`C1–C15`)

| Check | TP | FP | FN | Precision | Recall | F1 | F2 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C2` | 2 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C3` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C4` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C5` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C6` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C7` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C8` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C9` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C10` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C11` | 2 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C12` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C13` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C14` | 2 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |
| `C15` | 1 | 0 | 0 | 1.000 | 1.000 | 1.000 | 1.000 |

## Mismatches

None — 100% exact `(case × check)` agreement across all benchmark cases.

## Interpretation & Validity Threats

- **F2 emphasis:** Weighting recall twice as heavily as precision (`F2`) reflects pharmacovigilance risk asymmetry, where missing a hospitalisation flag (`C5`) or wrong suspect product (`C7`) carries greater regulatory and safety consequence than reviewing an extra alert.
- **Hard-negative specificity:** Zero false positives on negated/historical hospitalisations, Unicode microgram conversions (`500 µg` = `0.5 mg`), DMY/partial dates, concomitant medications, and cross-jurisdiction label differences confirms key scope guardrails work as designed.
- **Performance:** Measured mean latency of **3.35 ms/case** (p95 **6.13 ms/case**) supports the decoupled pre-lock architecture without degrading safety database response times.
- **Key limitation (template leakage):** Rules and benchmark cases were authored together for functional verification. Evaluating real generalization requires an independently phrased hold-out set (e.g., paraphrased narratives, OCR noise, and multi-patient literature cases) plus reviewer-logged precision from live feedback.

## Adversarial Stress Test & Low-Prevalence Simulation

Generated via `python main.py stress --write-doc`. These perturbations deliberately inject noise that rules were **not** hand-tuned against, exposing real operational blind spots (especially OCR errors).

### Noise-Channel Robustness

| Channel | Cases | TP | FP | FN | Precision | Recall | F1 | Notes |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `baseline` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | Unmodified 25-case benchmark |
| `uk_us_spelling` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | UK -> US clinical spelling swaps |
| `frequency_paraphrase` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | twice daily->q12h, once daily->every 24h, TID |
| `casing_whitespace` | 25 | 18 | 0 | 0 | 1.000 | 1.000 | 1.000 | ALL CAPS + double spaces |
| `ocr_corruption` | 25 | 17 | 0 | 1 | 1.000 | 0.944 | 0.971 | 0->O, g->q, l->1 OCR character noise (expected drops) |

### Low-Prevalence Simulation (`100` cases, `10` defective / 10% base rate)

| Metric | Value |
| :--- | :--- |
| Cases flagged (`C1–C13, C15`) | 10 |
| Case-level TP / FP / FN | 10 / 0 / 0 |
| Case-level Precision / Recall | 1.000 / 1.000 |
| Clean-case FPR | 0.0% |

### Sample Exposed Failure Modes

- [ocr_corruption] ICSR-101: missed ['C1']
