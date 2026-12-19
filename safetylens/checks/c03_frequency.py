"""C3: Dosing frequency wording vs structured frequency field."""

from __future__ import annotations

import re

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import split_sentences
from safetylens.parsers.frequency import extract_frequencies, parse_single_frequency
from safetylens.scoring import make_finding

_COMPOUND_RE = re.compile(r"\b(?:plus|\+)\b", re.IGNORECASE)


def check_frequency(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Compare structured frequency_text against prose frequency phrases."""
    struct_freq = parse_single_frequency(case.suspect_product.frequency_text, config.lexicons.frequency_per_day)
    if struct_freq is None:
        return []

    product_name = case.suspect_product.name.strip().lower()
    conmeds = [c.strip().lower() for c in case.concomitant_products]
    findings: list[Finding] = []
    seen: set[str] = set()

    for unit in iter_case_texts(case):
        for sent in split_sentences(unit.text):
            s_low = sent.text.lower()
            if product_name not in s_low:
                continue
            if any(cm in s_low for cm in conmeds) and product_name not in s_low:
                continue
            # Compound add-on regimens (e.g. "TID plus 500 mg at night") are evaluated by C4/C11
            if _COMPOUND_RE.search(sent.text):
                continue

            freqs = extract_frequencies(sent.text, config.lexicons.frequency_per_day)
            for pf in freqs:
                if pf.per_day == struct_freq.per_day:
                    continue
                dedup = f"{unit.doc_id or 'narr'}|{pf.per_day}"
                if dedup in seen:
                    continue
                seen.add(dedup)

                findings.append(
                    make_finding(
                        check_id="C3",
                        case_id=case.case_id,
                        config=config,
                        what_was_found=(
                            f"Structured frequency is '{case.suspect_product.frequency_text}' ({struct_freq.per_day}/day), "
                            f"while text states '{pf.raw}' ({pf.per_day}/day) for {case.suspect_product.name.strip()}."
                        ),
                        why_flagged=(
                            "Both frequencies are valid dictionary values, so field validation passes — yet exposure "
                            "differs materially between structured data and prose."
                        ),
                        where_evidence_is=(
                            f"Case field suspect_product.frequency_text (v{case.version}) vs {unit.location}: "
                            f"\"{sent.text}\""
                        ),
                        what_remains_uncertain=(
                            "A regimen change or dose titration over time could explain differing frequencies, or "
                            "one source may reflect prescription instructions rather than actual intake."
                        ),
                        what_needs_review=(
                            f"Confirm the actual dosing frequency for {case.suspect_product.name.strip()} and whether "
                            "daily dose and event interpretation require updating."
                        ),
                        evidence_spans=(
                            EvidenceSpan(location="suspect_product.frequency_text", quote=case.suspect_product.frequency_text or "", version=case.version),
                            EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page),
                        ),
                        uncertainty_tags=("regimen_change_possible",),
                    )
                )
    return findings
