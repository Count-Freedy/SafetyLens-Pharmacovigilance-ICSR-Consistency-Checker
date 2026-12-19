"""C7: Stale superseded product name persisting after a product correction."""

from __future__ import annotations

import re

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import split_sentences
from safetylens.scoring import make_finding

_CORRECTION_PAIR_RE = re.compile(
    r"(?:took|taken|received|used)\s+(?P<new>product\s+[a-z0-9]+|[A-Z][a-zA-Z0-9-]{2,})(?:\s+\d+\s*(?:mg|mcg|g))?,?\s+not\s+(?P<old>product\s+[a-z0-9]+|[A-Z][a-zA-Z0-9-]{2,})",
    re.IGNORECASE,
)


def _discover_superseded_names(case: CaseRecord) -> set[str]:
    current = case.suspect_product.name.strip().lower()
    conmeds = {c.strip().lower() for c in case.concomitant_products}
    superseded = {p.strip().lower() for p in case.suspect_product.previous_names if p.strip().lower() != current}

    for text in [fu.text for fu in case.follow_ups] + [d.text for d in case.source_documents]:
        for m in _CORRECTION_PAIR_RE.finditer(text):
            new_name = m.group("new").strip().lower()
            old_name = m.group("old").strip().lower()
            if new_name == current and old_name != current and old_name not in conmeds:
                superseded.add(old_name)

    return superseded - conmeds


def check_stale_product(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Detect superseded product references remaining in narrative, causality, or listedness fields."""
    superseded = _discover_superseded_names(case)
    if not superseded:
        return []

    current_name = case.suspect_product.name.strip()
    markers = config.lexicons.correction_markers
    hits: list[EvidenceSpan] = []

    for old_name in sorted(superseded):
        pat = re.compile(rf"(?<![a-z0-9]){re.escape(old_name)}(?![a-z0-9])", re.IGNORECASE)

        # Narrative check (skip explicit correction sentences explaining "not <old_name>")
        for sent in split_sentences(case.narrative):
            if pat.search(sent.text):
                s_low = sent.text.lower()
                if any(mk in s_low for mk in markers):
                    continue
                hits.append(EvidenceSpan(location=f"Narrative (v{case.version})", quote=sent.text, version=case.version))

        # Event-level causality rationale & listedness basis
        seen_event_quotes: set[tuple[str, str]] = set()
        for ev in case.events:
            if ev.causality_rationale and pat.search(ev.causality_rationale):
                key = ("causality_rationale", ev.causality_rationale)
                if key not in seen_event_quotes:
                    seen_event_quotes.add(key)
                    hits.append(
                        EvidenceSpan(
                            location=f"events[{ev.coded_term}].causality_rationale",
                            quote=ev.causality_rationale,
                            version=case.version,
                        )
                    )
            if ev.listedness_basis and pat.search(ev.listedness_basis):
                key = ("listedness_basis", ev.listedness_basis)
                if key not in seen_event_quotes:
                    seen_event_quotes.add(key)
                    hits.append(
                        EvidenceSpan(
                            location=f"events[{ev.coded_term}].listedness_basis",
                            quote=ev.listedness_basis,
                            version=case.version,
                        )
                    )

    if not hits:
        return []

    locations = "; ".join(f"{h.location}: \"{h.quote}\"" for h in hits)
    old_display = ", ".join(name.title() for name in sorted(superseded))
    return [
        make_finding(
            check_id="C7",
            case_id=case.case_id,
            config=config,
            what_was_found=(
                f"Superseded product name ({old_display}) still appears in {len(hits)} place(s) "
                f"after correction to '{current_name}'."
            ),
            why_flagged=(
                "Listedness and causality assessments referencing the wrong product undermine clinical "
                "validity and regulatory accuracy."
            ),
            where_evidence_is=locations,
            what_remains_uncertain=(
                "Confirm whether the earlier product was completely unexposed vs actually taken concomitantly "
                "before modifying assessments."
            ),
            what_needs_review=(
                f"Should narrative, causality rationale, and listedness basis be updated and reassessed "
                f"against '{current_name}'?"
            ),
            evidence_spans=tuple(hits),
            uncertainty_tags=("version_propagation_gap",),
        )
    ]
