"""C8: Reported symptom concepts present in text but omitted from structured coded events."""

from __future__ import annotations

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import analyze_context, split_sentences
from safetylens.parsers.regex_cache import alternation_pattern
from safetylens.scoring import make_finding


def _covered_concepts(case: CaseRecord, config: AppConfig) -> set[str]:
    covered: set[str] = set()
    coded_lower = [ev.coded_term.strip().lower() for ev in case.events]
    for concept, synonyms in config.lexicons.symptom_concepts.items():
        all_forms = [concept, *synonyms]
        if any(term in form or form in term for term in coded_lower for form in all_forms):
            covered.add(concept)
    # Apply composite syndrome coverage (e.g. angioedema subsumes lip/tongue swelling)
    for parent, children in config.lexicons.composite_event_coverage.items():
        if parent in covered:
            covered.update(children)
    return covered


def check_uncoded_events(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Identify affirmed symptom concepts in narrative/source absent from coded event list."""
    covered = _covered_concepts(case, config)
    missing: dict[str, tuple[str, EvidenceSpan]] = {}

    # Build synonym -> concept map once and scan with one compiled alternation regex
    syn_to_concept: dict[str, str] = {}
    for concept, synonyms in config.lexicons.symptom_concepts.items():
        if concept in covered:
            continue
        for syn in synonyms:
            syn_to_concept[syn.lower()] = concept
    if not syn_to_concept:
        return []
    combined_pat = alternation_pattern(tuple(syn_to_concept.keys()))

    for unit in iter_case_texts(case, include_followups=False):
        for sent in split_sentences(unit.text):
            for m in combined_pat.finditer(sent.text):
                syn = m.group(0).lower()
                concept = syn_to_concept[syn]
                if concept in missing:
                    continue
                ctx = analyze_context(
                    sent.text,
                    m.start(),
                    m.end(),
                    config.lexicons.context,
                    historical_year_cutoff=config.thresholds.hospitalisation_historical_year_cutoff,
                )
                if ctx.is_negated or ctx.is_historical:
                    continue
                missing[concept] = (
                    syn,
                    EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page),
                )

    findings: list[Finding] = []
    coded_display = ", ".join(ev.coded_term for ev in case.events) or "(none)"
    for concept, (syn, span) in missing.items():
        findings.append(
            make_finding(
                check_id="C8",
                case_id=case.case_id,
                config=config,
                what_was_found=(
                    f"Reported symptom concept '{concept}' (surface phrase '{syn}') appears in text "
                    f"but is absent from structured coded events [{coded_display}]."
                ),
                why_flagged=(
                    "A valid coded event is present so completeness checks pass, yet a distinct reported "
                    "symptom may be missing from coded safety evaluation and listedness checks."
                ),
                where_evidence_is=(
                    f"Structured events=[{coded_display}] (v{case.version}) vs {span.location}: \"{span.quote}\""
                ),
                what_remains_uncertain=(
                    "Under applicable MedDRA coding guidance, this symptom may be intentionally subsumed "
                    "into an existing coded term or represent baseline disease rather than an adverse reaction."
                ),
                what_needs_review=(
                    f"Does [{coded_display}] adequately represent '{syn}', or should an additional term "
                    f"(e.g., '{concept}') be coded or its exclusion documented?"
                ),
                evidence_spans=(
                    EvidenceSpan(location="events[*].coded_term", quote=coded_display, version=case.version),
                    span,
                ),
                uncertainty_tags=("coding_guidance_dependent",),
            )
        )
    return findings
