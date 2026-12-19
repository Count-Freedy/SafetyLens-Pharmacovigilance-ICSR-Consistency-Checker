"""C4: Recomputed daily dose (dose x frequency) vs stated daily dose."""

from __future__ import annotations

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.frequency import parse_single_frequency
from safetylens.parsers.units import parse_single_quantity, quantities_equal
from safetylens.scoring import detect_ocr_magnitude_ratio, make_finding


def check_daily_dose(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Recompute daily dose using Decimal arithmetic and compare against stated daily_dose."""
    dose = parse_single_quantity(case.suspect_product.dose_per_intake, config.parsing)
    freq = parse_single_frequency(case.suspect_product.frequency_text, config.lexicons.frequency_per_day)
    stated = parse_single_quantity(case.suspect_product.daily_dose, config.parsing)
    if not (dose and freq and stated):
        return []

    # Skip compound regimens explicitly stated in narrative/source (e.g., "plus 500 mg at night")
    combined_text = " ".join([case.narrative] + [d.text for d in case.source_documents]).lower()
    if " plus " in combined_text or " + " in combined_text:
        return []

    recomputed = dose.value_mg * freq.per_day
    if quantities_equal(
        recomputed,
        stated.value_mg,
        config.thresholds.dose_relative_tolerance,
        config.thresholds.dose_absolute_tolerance_mg,
    ):
        return []

    is_ocr, factor = detect_ocr_magnitude_ratio(stated.value_mg, recomputed, config)
    tags: list[str] = []
    uncertain = (
        "A split dose, taper, missed doses, or PRN intake could cause a stated daily total to differ "
        "from dose_per_intake × frequency."
    )
    if is_ocr and factor:
        tags.append("possible_ocr_zero_shift")
        uncertain += f" Values differ by {factor}, suggesting a possible decimal or zero-entry error."

    recomp_str = f"{format(recomputed.normalize(), 'f')} mg"
    return [
        make_finding(
            check_id="C4",
            case_id=case.case_id,
            config=config,
            what_was_found=(
                f"Stated daily dose ({stated.format_mg()}) disagrees with recomputed "
                f"{dose.format_mg()} × {freq.per_day}/day = {recomp_str}."
            ),
            why_flagged="Arithmetic mismatch between structured dose, frequency, and total daily dose.",
            where_evidence_is=(
                f"Case fields suspect_product.dose_per_intake='{case.suspect_product.dose_per_intake}', "
                f"frequency_text='{case.suspect_product.frequency_text}', daily_dose='{case.suspect_product.daily_dose}' "
                f"(v{case.version})."
            ),
            what_remains_uncertain=uncertain,
            what_needs_review=(
                f"Verify whether daily dose for {case.suspect_product.name.strip()} should be {recomp_str} "
                "or whether intake frequency/dose_per_intake needs correction."
            ),
            evidence_spans=(
                EvidenceSpan(
                    location="suspect_product.daily_dose",
                    quote=f"{case.suspect_product.dose_per_intake} × {case.suspect_product.frequency_text} vs {case.suspect_product.daily_dose}",
                    version=case.version,
                ),
            ),
            uncertainty_tags=tuple(tags),
        )
    ]
