# Limitations & Governance

SafetyLens is a **decision-support prototype** built exclusively with **synthetic, illustrative dummy data**. It is **not** a validated GxP computerized system and must not be used on real patient data or live regulatory submissions without formal qualification, privacy review, and medical oversight.

## Human-in-the-Loop Guarantees

- **No autonomous mutations:** Findings contain structured review questions, never database write actions or auto-corrections.
- **Evidence, not authority:** Quoted source passages may themselves contain transcription errors, outdated statements, or OCR artifacts. Part 4 (*What remains uncertain*) surfaces those alternative hypotheses explicitly.
- **Auditability:** Every rule is deterministic, versioned in source control, parameterized in `config.toml`, and tested against clean zero-finding baselines.

## Regulatory Alignment (Design Reference)

- **EMA GVP Module VI (Rev. 2)** — Sections `VI.B.7` and `VI.C.6.2.2`: distinction between significant follow-up, amendment, and nullification; importance of keeping narrative and structured fields synchronized across case versions.
- **FDA Postmarketing Safety Reporting** — `21 CFR 314.80(c)(1)(ii)` / `21 CFR 600.80(c)(1)(ii)` and ICH E2B(R3) identifiers (`C.1.1`–`C.1.5`, `C.1.11`, `E.i`, `G.k`, `H.1`).
- **CIOMS Working Group XIV (2025)** — *Artificial Intelligence in Pharmacovigilance*: risk-based approach, human oversight, transparency, robustness, privacy, fairness, and accountability.

## Known Technical Limitations

1. **Synthetic benchmark scope:** All bundled cases and reference labels are hand-authored illustrative examples designed to exercise specific consistency and edge-case rules. Real-world ICSR narratives include OCR noise, multi-patient literature articles, abbreviations, non-English text, and denser temporal clauses.
2. **Lexicon-based concept extraction:** Checks such as `C8` (uncoded symptoms) and `C15` (traceability) rely on configurable dictionaries rather than full MedDRA/WHODrug ontologies.
3. **Rule-based negation scope:** The lightweight ConText-style window handles common pre-/post-triggers and clause terminators, but deeply nested sentences or complex ellipses can still evade fixed windows.
4. **Template-drift / evaluation circularity:** Synthetic test suites measure functional correctness and edge-case coverage, not true real-world clinical prevalence or reviewer workload.
5. **No 21 CFR Part 11 / Annex 11 controls:** The local JSONL feedback store lacks electronic signatures, RBAC, and immutable enterprise audit trails.
