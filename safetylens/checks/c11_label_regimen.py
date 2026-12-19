"""C11: Regimen daily dose and indication checked against effective reference label."""

from __future__ import annotations

import re
from decimal import Decimal

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.frequency import estimate_regimen_daily_dose_mg
from safetylens.parsers.units import parse_single_quantity
from safetylens.scoring import make_finding


def _select_label(case: CaseRecord, labels: tuple[LabelRef, ...]) -> LabelRef | None:
    prod = case.suspect_product.name.strip().lower()
    jur = case.jurisdiction.strip().lower()
    assess_iso = case.assessment_date.strip()
    candidates = [
        l for l in labels if l.product.lower() == prod and l.jurisdiction.lower() == jur
    ]
    if not candidates:
        return None
    for lbl in candidates:
        if lbl.effective_from <= assess_iso and (lbl.effective_to is None or assess_iso <= lbl.effective_to):
            return lbl
    return candidates[0]


def check_label_regimen(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Compare structured/prose daily dose and indication against the effective reference label."""
    label = _select_label(case, labels)
    if label is None:
        return []

    issues: list[str] = []
    evidence: list[EvidenceSpan] = []

    # 1. Max daily dose check (structured AND compound prose estimate)
    if label.max_daily_dose_mg is not None:
        max_mg = Decimal(str(label.max_daily_dose_mg))
        stated = parse_single_quantity(case.suspect_product.daily_dose, config.parsing)
        prose_est = estimate_regimen_daily_dose_mg(" ".join(case.narrative.split()), config)
        candidates = [v for v in (stated.value_mg if stated else None, prose_est) if v is not None]
        peak = max(candidates) if candidates else None
        if peak is not None and peak > max_mg:
            issues.append(
                f"daily dose {format(peak.normalize(), 'f')} mg exceeds label {label.version} "
                f"maximum of {format(max_mg.normalize(), 'f')} mg/day"
            )
            evidence.append(
                EvidenceSpan(
                    location="suspect_product.daily_dose / label",
                    quote=f"{format(peak.normalize(), 'f')} mg vs max {format(max_mg.normalize(), 'f')} mg ({label.version})",
                    version=case.version,
                )
            )

    # 2. Indication vs label indications (checking both structured and source/narrative 'for <condition>')
    allowed = {ind.strip().lower() for ind in label.indications}
    struct_ind = (case.suspect_product.indication or "").strip().lower()
    if struct_ind and struct_ind not in allowed:
        issues.append(f"structured indication '{case.suspect_product.indication}' is outside label {label.version}")
        evidence.append(
            EvidenceSpan(location="suspect_product.indication", quote=case.suspect_product.indication or "", version=case.version)
        )

    seen_offlabel: set[str] = set()
    for unit in iter_case_texts(case, include_followups=False):
        t_low = unit.text.lower()
        for cond, syns in config.lexicons.medical_conditions.items():
            if cond in allowed or cond in seen_offlabel:
                continue
            for syn in syns:
                if re.search(rf"\bfor\s+{re.escape(syn)}\b", t_low):
                    seen_offlabel.add(cond)
                    issues.append(
                        f"text reports indication '{cond}' (not listed in label {label.version}; "
                        f"structured indication='{case.suspect_product.indication}')"
                    )
                    evidence.append(
                        EvidenceSpan(location=unit.location, quote=unit.text, doc_id=unit.doc_id, page=unit.page)
                    )
                    break

    if not issues:
        return []

    return [
        make_finding(
            check_id="C11",
            case_id=case.case_id,
            config=config,
            what_was_found="; ".join(issues) + ".",
            why_flagged=(
                "Each dose and indication entry is individually valid, so field validation passes — "
                "yet nothing verifies use against the applicable reference label."
            ),
            where_evidence_is="; ".join(f"{e.location}: \"{e.quote}\"" for e in evidence),
            what_remains_uncertain=(
                "The discrepancy may reflect legitimate off-label prescribing, a clinician titration above "
                "standard dose, or a default/prefilled indication carried over during data entry."
            ),
            what_needs_review=(
                f"Confirm the actual indication and daily dose for {case.suspect_product.name.strip()} "
                "and whether off-label use or overdose should be reflected in the case assessment."
            ),
            evidence_spans=tuple(evidence),
            uncertainty_tags=("possible_off_label_use",),
        )
    ]
