"""C10: Label version effective-date and jurisdiction-aware listedness consistency."""

from __future__ import annotations

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.dates import parse_structured_date
from safetylens.scoring import make_finding


def _find_label(labels: tuple[LabelRef, ...], product: str, version: str, jurisdiction: str) -> LabelRef | None:
    p_low, v_low, j_low = product.strip().lower(), version.strip().lower(), jurisdiction.strip().lower()
    for lbl in labels:
        if lbl.product.lower() == p_low and lbl.version.lower() == v_low and lbl.jurisdiction.lower() == j_low:
            return lbl
    return None


def _effective_label_on_date(labels: tuple[LabelRef, ...], product: str, jurisdiction: str, on_date) -> LabelRef | None:
    p_low, j_low = product.strip().lower(), jurisdiction.strip().lower()
    for lbl in labels:
        if lbl.product.lower() != p_low or lbl.jurisdiction.lower() != j_low:
            continue
        eff_from = lbl.effective_from
        eff_to = lbl.effective_to
        if eff_from <= on_date.isoformat() and (eff_to is None or on_date.isoformat() <= eff_to):
            return lbl
    return None


def check_listedness_label_batch(
    cases: list[CaseRecord],
    config: AppConfig,
    labels: tuple[LabelRef, ...] = (),
) -> list[Finding]:
    """Flag assessments citing an ineffective label version or conflicting listedness in the same jurisdiction."""
    findings: list[Finding] = []

    # Group strictly by (product, event, jurisdiction) so legitimate cross-jurisdiction diffs are NEVER flagged
    groups: dict[tuple[str, str, str], list[tuple[CaseRecord, object]]] = {}
    for case in cases:
        prod = case.suspect_product.name.strip().lower()
        jur = case.jurisdiction.strip().lower()
        for ev in case.events:
            if ev.label_version:
                groups.setdefault((prod, ev.coded_term.strip().lower(), jur), []).append((case, ev))

    for case in cases:
        assess_pd = parse_structured_date(case.assessment_date, config.parsing)
        if not assess_pd:
            continue
        prod = case.suspect_product.name.strip()
        jur = case.jurisdiction.strip()

        for ev in case.events:
            if not ev.label_version:
                continue
            cited = _find_label(labels, prod, ev.label_version, jur)
            if cited is None:
                continue

            eff_from = parse_structured_date(cited.effective_from, config.parsing)
            eff_to = parse_structured_date(cited.effective_to, config.parsing) if cited.effective_to else None
            out_of_window = (
                (eff_from and assess_pd.value < eff_from.value)
                or (eff_to and assess_pd.value > eff_to.value)
            )
            if not out_of_window:
                continue

            expected_lbl = _effective_label_on_date(labels, prod, jur, assess_pd.value)
            peers = groups.get((prod.lower(), ev.coded_term.strip().lower(), jur.lower()), [])
            related_ids = tuple(
                p_case.case_id
                for p_case, p_ev in peers
                if p_case.case_id != case.case_id and p_ev.listedness.lower() != ev.listedness.lower()
            )

            expected_note = (
                f" Label {expected_lbl.version} (effective {expected_lbl.effective_from}–"
                f"{expected_lbl.effective_to or 'open'}) applied on {assess_pd.value.isoformat()}."
                if expected_lbl
                else ""
            )
            peer_note = (
                f" Conflicts with comparable {jur} case(s) {', '.join(related_ids)}."
                if related_ids
                else ""
            )

            findings.append(
                make_finding(
                    check_id="C10",
                    case_id=case.case_id,
                    config=config,
                    what_was_found=(
                        f"{ev.coded_term} listedness ('{ev.listedness}') cites {prod} label {ev.label_version} "
                        f"(effective {cited.effective_from} to {cited.effective_to or 'open'}), "
                        f"outside the assessment date {assess_pd.value.isoformat()} in {jur}.{peer_note}"
                    ),
                    why_flagged=(
                        "Presence checks pass because a label and listedness exist, yet applying a label "
                        "not yet effective (or superseded) causes inconsistent listedness across comparable cases."
                    ),
                    where_evidence_is=(
                        f"Case {case.case_id}: assessment_date={assess_pd.value.isoformat()}, "
                        f"label_version={ev.label_version}, jurisdiction={jur}, basis='{ev.listedness_basis}'."
                    ),
                    what_remains_uncertain=(
                        "Confirm whether the assessment was intentionally back-dated or re-evaluated after the "
                        f"new label took effect.{expected_note}"
                    ),
                    what_needs_review=(
                        f"Was the applicable {jur} label version used for {ev.coded_term} on "
                        f"{assess_pd.value.isoformat()}, or should listedness be reassessed?"
                    ),
                    evidence_spans=(
                        EvidenceSpan(
                            location=f"events[{ev.coded_term}].label_version",
                            quote=f"{ev.label_version} (eff. {cited.effective_from}) vs assessed {assess_pd.value.isoformat()}",
                            version=case.version,
                        ),
                    ),
                    uncertainty_tags=("label_effective_window_mismatch", "jurisdiction_matched"),
                    related_case_ids=related_ids,
                )
            )
    return findings
