"""C5: Hospitalisation mentioned in text while seriousness flag is false."""

from __future__ import annotations

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import analyze_context, split_sentences
from safetylens.parsers.regex_cache import alternation_pattern
from safetylens.scoring import make_finding


def check_hospitalisation(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Flag hospitalisation evidence when no event marks seriousness_hospitalisation=True."""
    if not case.events or any(ev.seriousness_hospitalisation for ev in case.events):
        return []

    keywords = config.lexicons.hospitalisation_keywords
    kw_pat = alternation_pattern(tuple(keywords)) if keywords else None
    if kw_pat is None:
        return []
    ambiguous_kw = config.lexicons.hospitalisation_ambiguous_keywords
    findings: list[Finding] = []
    seen_docs: set[str] = set()

    for unit in iter_case_texts(case):
        unit_key = unit.doc_id or "narrative"
        if unit_key in seen_docs:
            continue

        for sent in split_sentences(unit.text):
            s_low = sent.text.lower()
            matched_kw = None
            for m in kw_pat.finditer(sent.text):
                ctx = analyze_context(
                    sent.text,
                    m.start(),
                    m.end(),
                    config.lexicons.context,
                    historical_year_cutoff=config.thresholds.hospitalisation_historical_year_cutoff,
                )
                if ctx.is_negated or ctx.is_historical:
                    continue
                matched_kw = m.group(0).lower()
                break

            if not matched_kw:
                continue

            seen_docs.add(unit_key)
            tags: list[str] = []
            uncertain = (
                "Confirm whether this represented inpatient admission or prolonged hospitalisation vs "
                "a brief outpatient/observation visit, and whether a later follow-up supersedes this document."
            )
            if any(ak in s_low for ak in ambiguous_kw):
                tags.append("ed_vs_inpatient_ambiguity")

            findings.append(
                make_finding(
                    check_id="C5",
                    case_id=case.case_id,
                    config=config,
                    what_was_found=(
                        f"Text references hospitalisation ('{matched_kw}'), while structured "
                        "seriousness_hospitalisation is false for all events."
                    ),
                    why_flagged=(
                        "Understated seriousness can affect expedited regulatory reporting eligibility "
                        "and submission timelines."
                    ),
                    where_evidence_is=(
                        f"Case field events[*].seriousness_hospitalisation=false (v{case.version}) vs "
                        f"{unit.location}: \"{sent.text}\""
                    ),
                    what_remains_uncertain=uncertain,
                    what_needs_review=(
                        "Does the documented evidence support selecting the hospitalisation seriousness criterion "
                        "for the relevant event(s)?"
                    ),
                    evidence_spans=(
                        EvidenceSpan(location="events[*].seriousness_hospitalisation", quote="false", version=case.version),
                        EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page),
                    ),
                    uncertainty_tags=tuple(tags),
                )
            )
            break

    return findings
