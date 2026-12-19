# Changelog

## 0.1.0 — 2026-12-19

Initial public release of **SafetyLens**:

- Deterministic parsing utilities for clinical units (`Decimal`, Unicode `µg`/`μg`/`mcg`), dates (ISO, DMY/MDY ambiguity, partial dates), dosing frequency / compound regimens, and ConText-style negation & temporality scoping.
- Fifteen ICH E2B(R3)-aligned consistency checks (`C1–C15`) covering strength, dates/timelines, frequency, daily-dose math, hospitalisation seriousness, outcome conflicts, stale product names, uncoded symptoms, dechallenge/peer causality, label effective-date/jurisdiction validity, label regimen limits, partial follow-up propagation, demographic conflicts, fuzzy duplicate linkage, and source traceability.
- Strict five-part finding format with risk-based prioritization and OCR/transposition uncertainty tagging.
- Append-only human-in-the-loop feedback store (`feedback` / `health` CLI commands) with noisy-rule precision alerts.
- Zero-dependency interactive HTML reviewer workbench (`--html-out`) with inline SVG case timelines and JSONL feedback export, plus optional Streamlit workbench (`app.py`) and disabled-by-default LLM phrasing hook.
- Synthetic 25-case benchmark, evaluation harness generating `docs/EVALUATION.md`, and GitHub Actions CI.
