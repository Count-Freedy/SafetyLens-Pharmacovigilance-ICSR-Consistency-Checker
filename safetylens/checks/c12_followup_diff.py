"""C12: Partial follow-up propagation across updated structured fields and narrative."""

from __future__ import annotations

import re

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.dates import extract_dates
from safetylens.scoring import make_finding

_PRODUCT_TOKEN_RE = re.compile(r"\bProduct\s+[A-Z0-9]+\b")
_STOP_RECOVERY_RE = re.compile(r"\b(?:back to normal|resolved|recovered)\b", re.IGNORECASE)
_CORRECTION_ONLY_RE = re.compile(r"\b(?:correction|clarification)\b", re.IGNORECASE)


def check_followup_diff(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Extract facts from follow-up correspondence and flag those absent from structured fields / narrative."""
    if not case.follow_ups:
        return []

    findings: list[Finding] = []
    suspect_low = case.suspect_product.name.strip().lower()
    prev_low = {p.strip().lower() for p in case.suspect_product.previous_names}
    conmed_low = {c.strip().lower() for c in case.concomitant_products}
    narr_low = " ".join(case.narrative.split()).lower()
    ref_year = None
    if case.assessment_date and len(case.assessment_date) >= 4:
        ref_year = int(case.assessment_date[:4])

    for fu in case.follow_ups:
        fu_low = fu.text.lower()
        # Skip single-fact product-correction / age-clarification notices handled by C7 / C13
        if _CORRECTION_ONLY_RE.search(fu.text) and "back to normal" not in fu_low and "course of" not in fu_low:
            continue

        total_facts = 0
        missing_facts: list[str] = []

        # Fact 1: Recovery / event stop date mentioned in follow-up
        if _STOP_RECOVERY_RE.search(fu.text):
            dates = extract_dates(fu.text, config.parsing, reference_year=ref_year)
            if dates:
                total_facts += 1
                has_end = any(ev.end_date for ev in case.events)
                if not has_end:
                    missing_facts.append(f"event stop/resolution date ({dates[0].value.isoformat()})")

        # Fact 2: Dose change mentioned
        if any(p in fu_low for p in config.lexicons.dose_change_phrases):
            total_facts += 1
            if not case.suspect_product.dose_change_recorded:
                missing_facts.append("dose change on suspect product")

        # Fact 3: Additional concomitant / interacting product mentioned
        for pm in _PRODUCT_TOKEN_RE.finditer(fu.text):
            pname = pm.group(0).strip()
            if pname.lower() in {suspect_low, *prev_low}:
                continue
            total_facts += 1
            if pname.lower() not in conmed_low:
                missing_facts.append(f"concomitant/interacting product '{pname}'")

        # Fact 4: Stale 'outcome unknown' still in narrative after structured outcome updated to recovered
        recovered_set = set(config.lexicons.outcome_recovered_values)
        if any(ev.outcome.strip().lower() in recovered_set for ev in case.events):
            if "outcome unknown" in narr_low or "unknown outcome" in narr_low:
                total_facts += 1
                missing_facts.append("narrative still states 'outcome unknown' despite updated outcome")

        if total_facts == 0 or not missing_facts:
            continue

        reflected = total_facts - len(missing_facts)
        findings.append(
            make_finding(
                check_id="C12",
                case_id=case.case_id,
                config=config,
                what_was_found=(
                    f"Follow-up {fu.followup_id} ({fu.date}) appears only partially applied: "
                    f"{len(missing_facts)} of {total_facts} extracted item(s) missing "
                    f"({reflected} reflected) — " + "; ".join(missing_facts) + "."
                ),
                why_flagged=(
                    "Version and completeness checks pass once a single field is updated and saved, "
                    "allowing remaining follow-up facts (stop date, dose change, interacting drugs) to drop."
                ),
                where_evidence_is=(
                    f"Follow-up {fu.followup_id} ({fu.date}): \"{fu.text}\" vs Case v{case.version} "
                    f"structured fields & narrative: \"{case.narrative}\""
                ),
                what_remains_uncertain=(
                    "Some items in correspondence may be irrelevant to the event, intentionally excluded, "
                    "or recorded in an unlinked attachment."
                ),
                what_needs_review=(
                    f"Verify that every relevant new fact from {fu.followup_id} was incorporated and "
                    "reassess whether interacting products or dose changes affect causality."
                ),
                evidence_spans=(
                    EvidenceSpan(location=f"Follow-up {fu.followup_id} ({fu.date})", quote=fu.text, doc_id=fu.followup_id),
                    EvidenceSpan(location=f"Narrative (v{case.version})", quote=case.narrative, version=case.version),
                ),
                uncertainty_tags=("partial_followup_propagation",),
            )
        )
    return findings
