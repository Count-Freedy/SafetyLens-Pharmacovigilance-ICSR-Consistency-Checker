"""C6: Outcome 'recovered' conflicting with ongoing / not-fully-resolved wording."""

from __future__ import annotations

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import analyze_context, split_sentences
from safetylens.parsers.regex_cache import alternation_pattern
from safetylens.scoring import make_finding


def check_outcome(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Flag events recorded as recovered when narrative or source describes unresolved status."""
    recovered_set = set(config.lexicons.outcome_recovered_values)
    recovered_events = [ev for ev in case.events if ev.outcome.strip().lower() in recovered_set]
    if not recovered_events:
        return []

    phrases = config.lexicons.outcome_conflict_phrases
    ph_pat = alternation_pattern(tuple(phrases)) if phrases else None
    if ph_pat is None:
        return []
    findings: list[Finding] = []
    seen_units: set[str] = set()

    for unit in iter_case_texts(case):
        unit_key = unit.doc_id or "narrative"
        if unit_key in seen_units:
            continue

        for sent in split_sentences(unit.text):
            s_low = sent.text.lower()
            matched_phrase = None
            for m in ph_pat.finditer(sent.text):
                ph = m.group(0).lower()
                # Skip historical initial-report wording handled specifically by C12
                if "at initial report" in s_low and ph in {"outcome unknown", "unknown outcome"}:
                    continue
                ctx = analyze_context(
                    sent.text,
                    m.start(),
                    m.end(),
                    config.lexicons.context,
                    historical_year_cutoff=config.thresholds.hospitalisation_historical_year_cutoff,
                )
                if ctx.is_negated:
                    continue
                matched_phrase = ph
                break

            if not matched_phrase:
                continue

            seen_units.add(unit_key)
            ev_names = ", ".join(ev.coded_term for ev in recovered_events)
            findings.append(
                make_finding(
                    check_id="C6",
                    case_id=case.case_id,
                    config=config,
                    what_was_found=(
                        f"Event outcome is recorded as 'recovered' ({ev_names}), while text states "
                        f"'{matched_phrase}'."
                    ),
                    why_flagged=(
                        "'Recovered' is a valid field value, so standard validation passes — yet the text "
                        "indicates the event may remain unresolved or have incomplete recovery."
                    ),
                    where_evidence_is=(
                        f"Case field events[*].outcome='recovered' (v{case.version}) vs "
                        f"{unit.location}: \"{sent.text}\""
                    ),
                    what_remains_uncertain=(
                        "In multi-event cases, unresolved wording may apply to a different event, or a later "
                        "follow-up may supersede this document date."
                    ),
                    what_needs_review=(
                        "Confirm whether the structured outcome is supported by the latest clinical status "
                        f"for {ev_names}."
                    ),
                    evidence_spans=(
                        EvidenceSpan(location="events[*].outcome", quote="recovered", version=case.version),
                        EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page),
                    ),
                    uncertainty_tags=("potential_later_followup",),
                )
            )
            break

    return findings
