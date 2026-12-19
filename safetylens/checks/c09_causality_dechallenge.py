"""C9: Dechallenge conflict, unrecorded competing risk factors, and peer causality divergence."""

from __future__ import annotations

import re

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import analyze_context, split_sentences
from safetylens.scoring import make_finding

_PRODUCT_TOKEN_RE = re.compile(r"\bProduct\s+[A-Z0-9]+\b")


def _single_case_dechallenge_and_factors(
    case: CaseRecord,
    config: AppConfig,
) -> tuple[list[EvidenceSpan], list[str], list[str]]:
    unknown_vals = set(config.lexicons.dechallenge_unknown_values)
    stop_phrases = config.lexicons.dechallenge_stop_phrases
    pos_phrases = config.lexicons.dechallenge_positive_phrases
    suspect_low = case.suspect_product.name.strip().lower()
    hist_low = {h.strip().lower() for h in case.patient.medical_history}
    conmed_low = {c.strip().lower() for c in case.concomitant_products}

    evidence: list[EvidenceSpan] = []
    issues: list[str] = []
    uncertain_notes: list[str] = []

    has_unknown_dech = any(ev.dechallenge.strip().lower() in unknown_vals for ev in case.events)
    dech_flagged = False

    for unit in iter_case_texts(case, include_followups=False):
        u_low = unit.text.lower()
        # 1. Dechallenge evidence vs unknown field across the document/narrative unit
        #    (handles semicolon-separated clauses like "stopped 02 Jun; improved by 09 Jun")
        if has_unknown_dech and not dech_flagged:
            has_stop = any(sp in u_low for sp in stop_phrases)
            has_pos = any(pp in u_low for pp in pos_phrases)
            if has_stop and has_pos:
                dech_flagged = True
                issues.append("text describes improvement after stopping while dechallenge field is 'unknown'")
                evidence.append(EvidenceSpan(location=unit.location, quote=unit.text, doc_id=unit.doc_id, page=unit.page))

        for sent in split_sentences(unit.text):
            s_low = sent.text.lower()
            # 2. Background competing risk factors (history & conmeds) in source docs
            if unit.is_source and ("background:" in s_low or "competing" in s_low):
                for cond, syns in config.lexicons.medical_conditions.items():
                    if cond in hist_low:
                        continue
                    for syn in syns:
                        m = re.search(rf"(?<![a-z]){re.escape(syn)}(?![a-z])", s_low)
                        if m:
                            ctx = analyze_context(sent.text, m.start(), m.end(), config.lexicons.context)
                            if not ctx.is_negated:
                                issues.append(f"source mentions background condition '{cond}' absent from medical_history")
                                evidence.append(EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page))
                                uncertain_notes.append(f"'{cond}' may act as a competing risk factor.")
                            break
                for pm in _PRODUCT_TOKEN_RE.finditer(sent.text):
                    pname = pm.group(0).strip()
                    if pname.lower() != suspect_low and pname.lower() not in conmed_low:
                        issues.append(f"source mentions concomitant '{pname}' absent from concomitant_products")
                        if not any(e.quote == sent.text for e in evidence):
                            evidence.append(EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page))

    return evidence, issues, uncertain_notes


def check_causality_and_dechallenge_batch(
    cases: list[CaseRecord],
    config: AppConfig,
    labels: tuple[LabelRef, ...] = (),
) -> list[Finding]:
    """Check dechallenge/risk-factor omissions and compare causality across comparable product-event cases."""
    findings: list[Finding] = []

    # Group by (product, event) for peer comparison
    groups: dict[tuple[str, str], list[CaseRecord]] = {}
    for case in cases:
        prod = case.suspect_product.name.strip().lower()
        for ev in case.events:
            groups.setdefault((prod, ev.coded_term.strip().lower()), []).append(case)

    for case in cases:
        evidence, issues, uncertain_notes = _single_case_dechallenge_and_factors(case, config)
        related: list[str] = []
        prod = case.suspect_product.name.strip().lower()

        for ev in case.events:
            peers = groups.get((prod, ev.coded_term.strip().lower()), [])
            for peer in peers:
                if peer.case_id == case.case_id:
                    continue
                peer_ev = next(
                    (pe for pe in peer.events if pe.coded_term.strip().lower() == ev.coded_term.strip().lower()),
                    None,
                )
                if not peer_ev:
                    continue
                if peer_ev.causality.strip().lower() != ev.causality.strip().lower():
                    # Only attach peer divergence when this case also has unrecorded evidence
                    # or a divergent lower causality classification with missing dechallenge/history
                    if issues:
                        related.append(peer.case_id)
                        issues.append(
                            f"causality '{ev.causality}' differs from comparable case {peer.case_id} "
                            f"('{peer_ev.causality}', dechallenge='{peer_ev.dechallenge}')"
                        )
                        evidence.append(
                            EvidenceSpan(
                                location=f"Comparable case {peer.case_id}",
                                quote=f"causality={peer_ev.causality}, dechallenge={peer_ev.dechallenge}",
                                version=peer.version,
                            )
                        )

        if not issues:
            continue

        # Deduplicate summary clauses while keeping order
        dedup_issues = list(dict.fromkeys(issues))
        uncertain = " ".join(
            [
                "Temporal sequence alone does not establish causation; differing causality can be justified by competing factors."
            ]
            + uncertain_notes
        )
        findings.append(
            make_finding(
                check_id="C9",
                case_id=case.case_id,
                config=config,
                what_was_found="; ".join(dedup_issues) + ".",
                why_flagged=(
                    "Cases reviewed in isolation pass field checks, hiding omitted dechallenge/risk-factor "
                    "evidence and unexplained divergence from comparable product–event assessments."
                ),
                where_evidence_is="; ".join(f"{e.location}: \"{e.quote}\"" for e in evidence),
                what_remains_uncertain=uncertain,
                what_needs_review=(
                    f"Confirm whether dechallenge and background risk factors for {case.case_id} were "
                    "considered, and whether the causality classification remains justified."
                ),
                evidence_spans=tuple(evidence),
                uncertainty_tags=tuple(["competing_factor_possible"] + (["cross_case_divergence"] if related else [])),
                related_case_ids=tuple(dict.fromkeys(related)),
            )
        )

    return findings
