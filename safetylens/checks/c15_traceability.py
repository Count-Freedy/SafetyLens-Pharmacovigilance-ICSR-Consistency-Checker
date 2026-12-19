"""C15: Source documentation and traceability (unsupported assertions & omitted history)."""

from __future__ import annotations

from safetylens.checks.base import _norm_ws
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import analyze_context, split_sentences
from safetylens.parsers.regex_cache import word_pattern
from safetylens.scoring import make_finding


def check_traceability(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Detect narrative 'no relevant medical history' claims unsupported or contradicted by sources."""
    narr_low = _norm_ws(case.narrative).lower()
    matched_assertion = next(
        (ph for ph in config.lexicons.no_history_phrases if ph in narr_low),
        None,
    )
    if not matched_assertion:
        return []

    hist_low = {h.strip().lower() for h in case.patient.medical_history}
    contradicting: list[tuple[str, EvidenceSpan]] = []
    source_addresses_history = False

    for doc in case.source_documents:
        for sent in split_sentences(_norm_ws(doc.text)):
            s_low = sent.text.lower()
            if any(ph in s_low for ph in config.lexicons.no_history_phrases):
                source_addresses_history = True
            for cond, syns in config.lexicons.medical_conditions.items():
                if cond in hist_low:
                    continue
                for syn in syns:
                    m = word_pattern(syn).search(s_low)
                    if m:
                        ctx = analyze_context(sent.text, m.start(), m.end(), config.lexicons.context)
                        if not ctx.is_negated:
                            contradicting.append(
                                (
                                    cond,
                                    EvidenceSpan(
                                        location=f"Source {doc.doc_id} ({doc.doc_type}, {doc.date}, p.{doc.page})",
                                        quote=sent.text,
                                        doc_id=doc.doc_id,
                                        page=doc.page,
                                    ),
                                )
                            )
                        break

    if source_addresses_history and not contradicting:
        return []

    evidence: list[EvidenceSpan] = [
        EvidenceSpan(location=f"Narrative (v{case.version})", quote=matched_assertion, version=case.version)
    ]
    if contradicting:
        cond_names = ", ".join(dict.fromkeys(c for c, _ in contradicting))
        evidence.extend(span for _, span in contradicting)
        what = (
            f"Narrative asserts '{matched_assertion}', but source documentation mentions "
            f"'{cond_names}' which is absent from structured medical_history."
        )
        why = (
            "Assertions not traceable to supporting source passages — or directly contradicted by "
            "an attachment — can distort risk-factor evaluation."
        )
        uncertain = (
            "The source finding could reflect an incidental note, unconfirmed test, or history acquired "
            "after the narrative was drafted."
        )
        tags = ("unsupported_assertion", "source_contradiction")
    else:
        what = (
            f"Narrative asserts '{matched_assertion}', yet no available source document addresses "
            "medical history."
        )
        why = "A polished narrative can appear complete even when a negative claim lacks source traceability."
        uncertain = "Supporting history may exist in an external correspondence or call record not attached here."
        tags = ("unsupported_assertion", "missing_source_support")

    return [
        make_finding(
            check_id="C15",
            case_id=case.case_id,
            config=config,
            what_was_found=what,
            why_flagged=why,
            where_evidence_is="; ".join(f"{e.location}: \"{e.quote}\"" for e in evidence),
            what_remains_uncertain=uncertain,
            what_needs_review=(
                "Is there source documentation confirming no relevant medical history, or should the "
                "narrative and structured medical history be updated?"
            ),
            evidence_spans=tuple(evidence),
            uncertainty_tags=tags,
        )
    ]
