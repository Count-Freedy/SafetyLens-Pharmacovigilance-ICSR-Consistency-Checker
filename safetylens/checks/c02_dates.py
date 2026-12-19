"""C2: Event onset date vs source dates and treatment timeline plausibility."""

from __future__ import annotations

from datetime import date

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import split_sentences
from safetylens.parsers.dates import ParsedDate, extract_dates, infer_date_roles, parse_structured_date
from safetylens.scoring import is_digit_transposition, make_finding


def _is_drug_start_sentence(sentence: str, product_name: str, start_date: date | None, parsed: ParsedDate) -> bool:
    s_low = sentence.lower()
    if start_date and parsed.value == start_date:
        return True
    if ("started " + product_name in s_low or "initiated " + product_name in s_low) and "onset" not in s_low:
        return True
    if "since " in s_low and product_name in s_low and "onset" not in s_low and "noticed" not in s_low:
        return True
    return False


def check_dates(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Validate treatment sequence and compare structured onset dates against onset-anchored text dates."""
    findings: list[Finding] = []
    start_parsed = parse_structured_date(case.suspect_product.start_date, config.parsing)
    end_parsed = parse_structured_date(case.suspect_product.end_date, config.parsing)

    # 1. Timeline plausibility: treatment end before start
    if start_parsed and end_parsed and end_parsed.value < start_parsed.value:
        findings.append(
            make_finding(
                check_id="C2",
                case_id=case.case_id,
                config=config,
                what_was_found=(
                    f"Treatment end date ({end_parsed.value.isoformat()}) precedes start date "
                    f"({start_parsed.value.isoformat()}) for {case.suspect_product.name.strip()}."
                ),
                why_flagged="Chronologically impossible therapy interval distorts exposure and time-to-onset.",
                where_evidence_is=(
                    f"Case fields suspect_product.start_date={case.suspect_product.start_date} and "
                    f"suspect_product.end_date={case.suspect_product.end_date} (v{case.version})."
                ),
                what_remains_uncertain=(
                    "One of the two dates may contain a month/day swap, year typo, or partial-date transcription error."
                ),
                what_needs_review=(
                    f"Verify start and stop dates for {case.suspect_product.name.strip()} against source documentation."
                ),
                evidence_spans=(
                    EvidenceSpan(location="suspect_product.start_date", quote=case.suspect_product.start_date or "", version=case.version),
                    EvidenceSpan(location="suspect_product.end_date", quote=case.suspect_product.end_date or "", version=case.version),
                ),
                uncertainty_tags=("implausible_sequence",),
            )
        )

    # Collect structured onset dates
    event_onsets: list[tuple[str, ParsedDate]] = []
    for ev in case.events:
        pd = parse_structured_date(ev.onset_date, config.parsing)
        if pd:
            event_onsets.append((ev.coded_term, pd))
    if not event_onsets:
        return findings

    known_dates = {pd.value for _, pd in event_onsets}
    known_stop_dates = {end_parsed.value} if end_parsed else set()
    for ev in case.events:
        ep = parse_structured_date(ev.end_date, config.parsing)
        if ep:
            known_stop_dates.add(ep.value)

    primary_onset = event_onsets[0][1]
    ref_year = primary_onset.value.year
    product_name = case.suspect_product.name.strip().lower()
    seen_conflicts: set[str] = set()

    for unit in iter_case_texts(case, include_followups=False):
        for sent in split_sentences(unit.text):
            dates_in_sent = extract_dates(sent.text, config.parsing, reference_year=ref_year)
            if not dates_in_sent:
                continue
            roles = infer_date_roles(sent.text, dates_in_sent[0], config.lexicons.date_role_keywords)
            # Only compare onset-anchored sentences and ignore pure confirmation/discharge/stop clauses
            if "onset" not in roles:
                continue
            if "confirmation" in roles and not any(k in sent.text.lower() for k in ("noticed", "onset", "began", "developed")):
                continue

            for pd in dates_in_sent:
                if _is_drug_start_sentence(sent.text, product_name, start_parsed.value if start_parsed else None, pd):
                    continue
                if pd.value in known_dates or pd.value in known_stop_dates:
                    continue
                if "discharge" in sent.text.lower() or "confirmed" in sent.text.lower():
                    # Check if a closer keyword immediately precedes this specific date
                    local_before = sent.text[max(0, pd.span[0] - 25) : pd.span[0]].lower()
                    if any(w in local_before for w in ("confirmed", "discharged", "discharge", "stopped", "resolving")):
                        continue

                # Skip follow-up/stop/improvement dates that are not event onset dates
                local_before = sent.text[max(0, pd.span[0] - 32) : pd.span[0]].lower()
                if any(
                    w in local_before
                    for w in (
                        "stopped",
                        "discontinued",
                        "withdrawn",
                        "started on",
                        "since ",
                        "improved",
                        "resolved",
                        "resolving",
                        "normal on",
                        "stop by",
                    )
                ):
                    continue

                dedup = f"{unit.doc_id or 'narr'}|{pd.value.isoformat()}"
                if dedup in seen_conflicts:
                    continue
                seen_conflicts.add(dedup)

                tto_struct = (primary_onset.value - start_parsed.value).days if start_parsed else None
                tto_src = (pd.value - start_parsed.value).days if start_parsed else None
                tto_msg = (
                    f" Time-to-onset shifts from {tto_struct} days to {tto_src} days."
                    if tto_struct is not None and tto_src is not None
                    else ""
                )

                tags: list[str] = []
                uncertain_notes = [
                    "The text date could reflect an initial estimate, a follow-up clarification, or a different symptom date."
                ]
                if pd.precision == "partial":
                    tags.append("partial_date")
                    uncertain_notes.append(f"'{pd.raw}' lacks an explicit year; inferred {ref_year} from structured onset.")
                if pd.ambiguous_dmy_mdy:
                    tags.append("ambiguous_dmy_mdy")
                    uncertain_notes.append(
                        f"Numeric date '{pd.raw}' is ambiguous between DMY and MDY (parsed using configured {config.parsing.date_order})."
                    )
                if is_digit_transposition(primary_onset.value.day, pd.value.day) and primary_onset.value.month == pd.value.month:
                    tags.append("possible_digit_transposition")
                    uncertain_notes.append(
                        f"Day values ({primary_onset.value.day} vs {pd.value.day}) are adjacent-digit transpositions — possible keystroke error."
                    )

                findings.append(
                    make_finding(
                        check_id="C2",
                        case_id=case.case_id,
                        config=config,
                        what_was_found=(
                            f"Event onset date for '{event_onsets[0][0]}' is recorded as "
                            f"{primary_onset.value.isoformat()}, while text reports '{pd.raw}' ({pd.value.isoformat()})."
                        ),
                        why_flagged=(
                            "Each date is individually valid and post-therapy start, so sequence checks pass — "
                            f"but onset conflicts across records.{tto_msg}"
                        ),
                        where_evidence_is=(
                            f"Case field events[0].onset_date={primary_onset.value.isoformat()} (v{case.version}) vs "
                            f"{unit.location}: \"{sent.text}\""
                        ),
                        what_remains_uncertain=" ".join(uncertain_notes),
                        what_needs_review=(
                            "Confirm which onset date is supported by primary records and whether time-to-onset "
                            "and causality assessment need reassessment."
                        ),
                        evidence_spans=(
                            EvidenceSpan(location="events[0].onset_date", quote=primary_onset.value.isoformat(), version=case.version),
                            EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page),
                        ),
                        uncertainty_tags=tuple(tags),
                    )
                )
    return findings
