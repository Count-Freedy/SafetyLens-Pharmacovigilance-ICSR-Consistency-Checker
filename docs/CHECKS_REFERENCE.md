# Checks Reference

Catalog of the 15 rule-based consistency checks in SafetyLens covering common pharmacovigilance data-integrity dimensions and mapped to relevant **ICH E2B(R3)** elements.

| ID | Check | E2B(R3) Anchor(s) | Scope | Primary Discrepancy Caught | Key Guardrails / Uncertainty Handling |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C1` | Strength vs source | `G.k.4.r.1a/b`, `G.k.4.r.8`, `H.1` | Single case | Structured strength differs from source doc or narrative (e.g., `50 mg` vs `5 mg`) | Normalizes `mg`/`g`/`mcg`/`μg`/`µg`; handles `"10 mg tablet"` and ranges; tags 10× ratio as possible OCR/zero-drop uncertainty |
| `C2` | Onset date & timeline | `E.i.4`, `G.k.4.r.4/5` | Single case | Onset date conflicts with source date, or treatment end precedes start | Supports ISO, `12 May`, `12/05/2026` (configured DMY default); flags partial dates and DMY/MDY ambiguity in `what_remains_uncertain` |
| `C3` | Frequency words | `G.k.4.r.2/3`, `G.k.4.r.8` | Single case | Structured frequency differs from regimen wording (e.g., `once daily` vs `"twice daily"`) | Maps configurable prose & Latin abbreviations (`QD`, `BID`, `TID`, `QID`, `PRN`, `"every 8 hours"`) |
| `C4` | Daily dose arithmetic | `G.k.4.r.1`, `G.k.4.r.2/3` | Single case | Recomputed `dose × frequency` (using `Decimal`) differs from stated daily dose | Respects configured rounding tolerance; supports add-on clauses (e.g., `"1,000 mg three times daily plus 500 mg at night"`) and dose ranges |
| `C5` | Hospitalisation seriousness | `E.i.3.2c`, `H.1` | Single case | Inpatient admission mentioned in source/narrative while hospitalisation flag is `false` | ConText-style negation & temporality filter skips `"no hospitalisation"`, `"ruled out"`, and distant historical admissions |
| `C6` | Outcome conflict | `E.i.7`, `H.1` | Single case | Outcome entered as `"recovered"` while text says `"not fully resolved"`, `"ongoing"`, etc. | Ignores negated unresolved phrases; quotes exact qualifying clause and document date |
| `C7` | Stale product after correction | `G.k.2.2`, `H.1` | Single case | Prior/superseded product name still appears in narrative, causality rationale, or listedness basis | Uses explicit `previous_names` and correction patterns (`"took X, not Y"`); ignores legitimate concomitant products and correction statements themselves |
| `C8` | Uncoded reported symptom | `E.i`, `H.1` | Single case | Distinct reported symptom concept appears in source/narrative without a matching coded event | Uses configurable symptom-to-concept synonyms and skips negated symptoms (e.g., `"no difficulty breathing"`) |
| `C9` | Dechallenge, history & peer causality | `E.i`, `G.k`, `H.1` | Single + batch | Narrative describes improvement after stop while dechallenge is `"unknown"`; unrecorded history/conmed; divergent causality vs comparable case | Highlights competing risk factors so legitimate differences are distinguished from overlooked evidence |
| `C10` | Label version & listedness | `E.i`, label ref | Batch | Same product–event pair has conflicting listedness, or assessment cites a label not yet effective on assessment date | Groups by product + event + jurisdiction; never flags legitimate cross-jurisdiction differences |
| `C11` | Regimen & indication vs label | `G.k.4`, `G.k.7`, label ref | Single case | Daily dose exceeds label maximum, or source indication is outside the reference label / differs from structured indication | Explicitly asks whether off-label use vs data-entry error explains the gap |
| `C12` | Partial follow-up propagation | `C.1.5`, `H.1`, follow-ups | Single case | Follow-up text introduces multiple new facts (stop date, dose change, conmed, outcome) but only a subset reached structured fields / narrative | Checks each extracted fact independently so partial updates do not hide behind a saved version bump |
| `C13` | Demographic conflict | `D.2`, follow-ups | Single case | Age/sex conflicts between structured record and follow-up/source (e.g., `54` vs `45`) | Flags digit transpositions in `what_remains_uncertain` without assuming the newest value is right |
| `C14` | Fuzzy duplicate / related cases | `C.1.1`, `D.2`, `E.i`, `G.k` | Batch | Two distinct case IDs share similar product, event, onset window, and patient details despite minor spelling/age differences | Configurable composite similarity threshold; surfaces both matching and conflicting fields |
| `C15` | Traceability & unsupported assertions | `H.1`, source docs | Single case | Narrative asserts `"no relevant medical history"` absent from sources, or source records a relevant condition omitted from structured history | Distinguishes absent evidence from contradictory evidence |

---

## Severity & Risk Prioritization

Each finding receives a configurable `risk_score` (`0–100`) derived from three weighted dimensions in `config.toml`:

- **Patient Safety Impact** (e.g., hospitalisation miss, 10× strength/dose error, wrong suspect product)
- **Regulatory Compliance Impact** (e.g., seriousness/expedited timeline, label version validity, incomplete follow-up)
- **Case Quality / Assessment Impact** (e.g., missing symptom coding, stale narrative wording, traceability gap)

Severity bands (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) map cleanly from configured thresholds in `config.toml`.
