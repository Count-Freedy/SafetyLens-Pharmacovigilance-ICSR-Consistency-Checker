# Test Cases & Benchmark Catalog

Every case ID, sample file, label reference, and pytest count in this catalog is taken directly from the repository (`data/cases/manifest.json`, `data/e2b_samples/`, `data/labels/`, and `tests/`).

> **Current baseline:** **25** synthetic benchmark cases · **1** ICH E2B(R3) XML sample · **5** reference labels · **7** test modules (**88 collected tests**).  
> *Note: Full aggregate metrics and latency timings live in the auto-generated [EVALUATION.md](EVALUATION.md).*

---

## 1. End-to-End Flow: Input → `HOLD_BEFORE_LOCK`

Here is what happens step by step when `ICSR-103` (`data/cases/case_03_seriousness_outcome.json`) runs through SafetyLens:

1. **Load (Read-Only):** `safetylens/models.py` (or `safetylens/e2b_loader.py` for `.xml`) loads structured fields (`Product C`, `10 mg`, `once daily`, `seriousness_hospitalisation: false`, `outcome: "recovered"`), narrative, and `DOC-103` (hospital discharge summary).
2. **Parse & Scope:** `safetylens/parsers/` normalizes units (`Decimal`), dates, frequency phrases, and runs ConText-style negation/temporality scoping over sentences.
3. **Evaluate (`C1–C15`):**
   - `C5` finds `"hospitalised for 2 days"` (narrative) and `"Admitted via emergency department"` (`DOC-103`) — neither negated nor historical — while `seriousness_hospitalisation` is `false`.
   - `C6` finds `"not fully resolved"` in both narrative and `DOC-103` while `outcome` is `"recovered"`.
4. **Score & Tag:** `safetylens/scoring.py` assigns `risk_score: 92/100` (`CRITICAL`) and emits immutable five-part findings with deterministic hashes and evidence quotes.
5. **Readiness Gate:** `safetylens/readiness.py` computes **`completeness = 1.00` (`well_documented = True`)** and **`consistency = 3/100`**, resulting in **`HOLD_BEFORE_LOCK`** (exit code `2` under `--strict`).

---

## 2. Benchmark Cases (`data/cases/manifest.json` — 25 Cases)

### Planted Consistency & Edge-Case Defects (`16` cases / `18` `(case × check)` pairs)

| Case ID | File | Bucket | Expected Check(s) | Readiness Gate | Planted Scenario |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ICSR-101` | `case_01_strength_mismatch.json` | `consistency` | `C1`, `C11` | `HOLD_BEFORE_LOCK` (`0.70` / `15`) | `Product A` strength `50 mg` vs `DOC-101` `5 mg` tablet (`10×` OCR/zero hypothesis), cascading above `20 mg` label max |
| `ICSR-102` | `case_02_uncoded_symptom.json` | `consistency` | `C8` | `REVIEW_RECOMMENDED` (`0.70` / `44`) | Itching omitted from coded events (only `Rash`); negated symptoms ignored |
| `ICSR-103` | `case_03_seriousness_outcome.json` | `consistency` | `C5`, `C6` | `HOLD_BEFORE_LOCK` (`1.00` / `3`) | Hospitalisation flag `false` despite admission; outcome `recovered` despite `not fully resolved` |
| `ICSR-104` | `case_04_onset_date_conflict.json` | `consistency` | `C2` | `REVIEW_RECOMMENDED` (`0.70` / `29`) | Onset `12 May` vs `DOC-104` `21 May` (`2` vs `11` days time-to-onset) |
| `ICSR-105` | `case_05_frequency_mismatch.json` | `consistency` | `C3` | `REVIEW_RECOMMENDED` (`0.70` / `24`) | Structured `once daily` vs source `twice daily` (daily dose halved) |
| `ICSR-106` | `case_06_stale_product.json` | `consistency` | `C7` | `HOLD_BEFORE_LOCK` (`0.70` / `8`) | `Product G` persists in narrative, causality rationale, and listedness basis after correction to `F` |
| `ICSR-107B` | `case_07b_causality_mismatch.json` | `consistency` | `C9` | `REVIEW_RECOMMENDED` (`0.70` / `27`) | Dechallenge `unknown` vs improved after stop; unrecorded hypothyroidism & `Product I`; diverges from `ICSR-107A` |
| `ICSR-108B` | `case_08b_label_mismatch.json` | `consistency` | `C10` | `REVIEW_RECOMMENDED` (`0.70` / `30`) | Cites `v3.0` (eff. `01 Jul 2025`) on `24 Jun 2025`; conflicts with `ICSR-108A` in EU |
| `ICSR-109` | `case_09_label_regimen.json` | `consistency` | `C11` | `REVIEW_RECOMMENDED` (`0.70` / `22`) | `3,500 mg/day` exceeds `3,000 mg` max; weight loss off-label vs `type 2 diabetes mellitus` |
| `ICSR-110` | `case_10_partial_followup.json` | `consistency` | `C12` | `HOLD_BEFORE_LOCK` (`1.00` / `20`) | Only 1 of 4 follow-up facts applied; stop date, dose change, `Product M`, and narrative update missing |
| `ICSR-111` | `case_11_age_mismatch.json` | `consistency` | `C13` | `REVIEW_RECOMMENDED` (`0.70` / `50`) | Age `54` retained vs follow-up `45` (adjacent-digit transposition uncertainty) |
| `DUP-001A` | `case_12a_duplicate_a.json` | `consistency` | `C14` | `REVIEW_RECOMMENDED` (`0.70` / `44`) | Potential duplicate pair A (estimated age `60`, `Diarrhoea`) |
| `DUP-001B` | `case_12b_duplicate_b.json` | `consistency` | `C14` | `REVIEW_RECOMMENDED` (`0.70` / `44`) | Potential duplicate pair B (age `62`, `Diarrhea`, trailing space in product) |
| `ICSR-113` | `case_13_traceability_gap.json` | `consistency` | `C15` | `REVIEW_RECOMMENDED` (`0.70` / `45`) | Narrative claims no relevant medical history while source notes CKD |
| `EDGE-END-BEFORE-START` | `edge_date_end_before_start.json` | `edge_case` | `C2` | `REVIEW_RECOMMENDED` (`0.70` / `29`) | Treatment end date precedes start date |
| `EDGE-DOSE-MATH` | `edge_daily_dose_math_error.json` | `edge_case` | `C4` | `REVIEW_RECOMMENDED` (`0.70` / `24`) | `10 mg × twice daily = 20 mg`, but stated `daily_dose` is `10 mg` |

### Clean Baselines & Hard-Negative Guardrails (`9` cases — `0` Expected Findings)

| Case ID | File | Bucket | Readiness Gate | What Guardrail It Proves |
| :--- | :--- | :--- | :--- | :--- |
| `CLN-001` | `clean_01.json` | `clean` | `READY_TO_LOCK` (`1.00` / `100`) | Clean baseline with explicit negation of hospitalisation |
| `CLN-002` | `clean_02.json` | `clean` | `READY_TO_LOCK` (`1.00` / `100`) | Legitimate concomitant drug and valid label regimen |
| `CLN-003` | `clean_03.json` | `clean` | `READY_TO_LOCK` (`1.00` / `100`) | Consistent serious hospitalised ongoing case (`true` flag matches text) |
| `ICSR-107A` | `case_07a_comparable_a.json` | `clean` | `READY_TO_LOCK` (`1.00` / `100`) | Comparable reference case A (probable causality, positive dechallenge) |
| `ICSR-108A` | `case_08a_label_ref.json` | `clean` | `READY_TO_LOCK` (`0.70` / `100`) | Reference label case (valid `v2.0` label for `16 Jun 2025` EU) |
| `EDGE-HOSP-NEG` | `edge_negated_hospitalisation.json` | `hard_negative` | `READY_TO_LOCK` (`1.00` / `100`) | Negated & `2019` historical hospitalisation → zero `C5` findings |
| `EDGE-UNITS` | `edge_ranges_and_units.json` | `hard_negative` | `READY_TO_LOCK` (`0.70` / `100`) | `500 µg` / `500 mcg` equals `0.5 mg` and `1000 mcg` equals `1 mg` → zero `C1`/`C4` findings |
| `EDGE-DATES-CLEAN` | `edge_date_formats_clean.json` | `hard_negative` | `READY_TO_LOCK` (`0.70` / `100`) | DMY `12/05/2026` and partial `12 May` match `2026-05-12` → zero `C2` findings |
| `EDGE-LEGIT-VAR` | `edge_legit_comed_and_label.json` | `hard_negative` | `READY_TO_LOCK` (`0.70` / `100`) | Valid US `v3.0-US` label (eff. `01 May 2025`) & concomitant `Product G` → zero `C7`/`C10` findings |

---

## 3. Sample ICH E2B(R3) XML & Reference Labels

- **`data/e2b_samples/sample_e2b_r3_icsr.xml` (`EU-SAFETYLENS-XML-001`):**  
  `48y` female, `Product A` `50 mg` (`G.k.4.r.2 = 0.5`, `G.k.4.r.3 = d` → `twice daily`), `daily_dose = 50 mg`, `E.i.3.2c = false`, `E.i.7 = 1` (`recovered`). Narrative & `XML-DOC-01` state `5 mg`, hospitalised 2 days, and `not fully resolved`. Verified to trigger `C1`, `C4`, `C5`, `C6`, `C11` and `HOLD_BEFORE_LOCK`.
- **`data/labels/reference_labels.json` (`5` illustrative label entries):**  
  `Product A` `v1.0` (`EU`, max `20 mg/day`), `Product J` `v2.0` (`EU`, `2025-01-01`–`2025-06-30`), `Product J` `v3.0` (`EU`, eff. `2025-07-01`), `Product J` `v3.0-US` (`US`, eff. `2025-05-01`), and `Product K` `v1.0` (`EU`, max `3000 mg/day`).

---

## 4. Automated Test Suite (`tests/` — 88 Collected Tests)

| Test File | Test Functions | Collected Tests | Coverage Scope |
| :--- | ---: | ---: | :--- |
| `tests/test_parsers.py` | 8 | 8 | Unit normalization (`µg`/`mcg`/`mg`), ranges & formulation, date formats/ambiguity, frequency longest-match, compound regimens, ConText negation/historical scope, OCR & transposition heuristics |
| `tests/test_checks_core.py` | 10 | 33 | Parametrized clean-zero assertions across core checks, hard negatives, `C1–C7` planted defects, and strict five-part finding contract |
| `tests/test_checks_full.py` | 10 | 12 | All 15 checks zero-findings on clean cases, `C8–C15` planted defects, label jurisdiction/date guards, and full manifest evaluation |
| `tests/test_holdout_and_feedback.py` | 4 | 4 | Independently phrased hold-out narratives, JSONL feedback loop & noisy-rule alert, disabled-by-default LLM hook invariants, HTML workbench export & CLI smoke |
| `tests/test_v02_features.py` | 4 | 4 | E2B(R3) XML loader & UCUM mapping, Completeness vs Consistency readiness separation, stress test channels, CLI `--strict` exit code `2` & quadrant HTML |
| `tests/test_api.py` | 4 | 4 | FastAPI `/api/overview`, `/api/cases/{id}`, `/api/findings`, `/api/export/{json,csv}`, `/api/analyze-text` (E2B XML), and `/api/stress` |
| `tests/test_security_and_hardening.py` | 23 | 23 | XML security (XXE, Billion Laughs, DTD, malformed XML, bad/range age, bad page/version, missing drug), FastAPI hardening (`/api/health`, `/api/ready`, security headers, CORS allowlist, `413` `2 MB` body cap, `400`/`404`/`422` schemas), multi-drug & edge-case checks, CLI `readiness`/`--strict` exit codes |
| **Total** | **63** | **88** | *`v1.0.0` production baseline* |

---

## 5. Adversarial Stress Channels (`safetylens/stress_test.py`)

| Channel | Perturbation Applied | Purpose |
| :--- | :--- | :--- |
| `baseline` | Unmodified 25-case benchmark | Reference comparison baseline |
| `uk_us_spelling` | `hospitalisation↔hospitalization`, `diarrhoea↔diarrhea`, `haematuria↔hematuria`, `hyponatraemia↔hyponatremia`, `melaena↔melena` | Verifies clinical spelling invariance |
| `frequency_paraphrase` | `twice daily → q12h`, `once daily → every 24 hours`, `three times daily → TID` | Verifies regimen wording robustness |
| `casing_whitespace` | `ALL CAPS` + repeated double spaces | Catches whitespace-sensitive regex/negation bypasses |
| `ocr_corruption` | `50 mg → 5O mg`, `5 mg → 5 mq`, `1,000 mg → 1,OOO mg`, `hospitalised → hospita1ised` | Exposes real OCR blind spots (currently misses `C1` on `ICSR-101` — see [EVALUATION.md](EVALUATION.md)) |
| Low-prevalence simulation | `100` synthetic cases (`90` clean, `10` defective / `10%` base rate) | Measures alert burden & clean-case FPR at realistic prevalence |

---

## 6. Reproduce Everything Locally

```bash
# Run all 88 automated tests
python -m pytest -v

# Check the single ICH E2B(R3) XML sample with strict gate (exits 2 on HOLD_BEFORE_LOCK)
python main.py check data/e2b_samples/sample_e2b_r3_icsr.xml --strict

# Print the 25-case Completeness x Consistency readiness matrix
python main.py readiness

# Re-run benchmark evaluation and adversarial stress test (writes docs/EVALUATION.md)
python main.py eval --write-doc
python main.py stress
```
