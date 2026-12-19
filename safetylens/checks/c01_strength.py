"""C1: Product strength in structured field vs source documents / narrative."""

from __future__ import annotations

import re

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import split_sentences
from safetylens.parsers.units import extract_quantities, parse_single_quantity, quantities_equal
from safetylens.scoring import detect_ocr_magnitude_ratio, make_finding

_COMPOUND_RE = re.compile(r"\b(?:plus|\+)\b", re.IGNORECASE)


def check_strength(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Compare structured suspect product strength against anchored text mentions."""
    structured_strength = parse_single_quantity(case.suspect_product.strength, config.parsing)
    if structured_strength is None:
        return []

    structured_dose = parse_single_quantity(case.suspect_product.dose_per_intake, config.parsing)
    product_name = case.suspect_product.name.strip().lower()
    other_products = [
        p.strip().lower()
        for p in (*case.concomitant_products, *case.suspect_product.previous_names)
        if p.strip().lower() != product_name
    ]
    rel_tol = config.thresholds.dose_relative_tolerance
    abs_tol = config.thresholds.dose_absolute_tolerance_mg

    findings: list[Finding] = []
    seen_values: set[str] = set()

    for unit in iter_case_texts(case):
        for sent in split_sentences(unit.text):
            s_low = sent.text.lower()
            # Skip sentences talking only about concomitant/superseded drugs or compound add-on regimens
            if product_name not in s_low and not any(
                w in s_low for w in config.lexicons.formulation_words
            ):
                continue
            if any(op in s_low for op in other_products) and product_name not in s_low:
                continue
            if _COMPOUND_RE.search(sent.text):
                continue

            qtys = extract_quantities(sent.text, config.parsing, config.lexicons.formulation_words)
            for qty in qtys:
                if qty.is_daily_total_context:
                    continue
                # Nearest preceding product-name attribution prevents "not Product G 200 mg" collisions
                if other_products:
                    qty_pos = qty.span[0]
                    prev_suspect = s_low.rfind(product_name, 0, qty_pos)
                    prev_other = max((s_low.rfind(op, 0, qty_pos) for op in other_products), default=-1)
                    if prev_other > prev_suspect:
                        continue
                # Skip a dose-per-intake mention that legitimately differs from tablet strength
                if structured_dose and not qty.is_formulation_strength:
                    if quantities_equal(qty.value_mg, structured_dose.value_mg, rel_tol, abs_tol):
                        continue

                # If a range contains the structured strength, do not falsely flag
                if qty.is_range and qty.high_value_mg is not None:
                    if qty.value_mg <= structured_strength.value_mg <= qty.high_value_mg:
                        continue

                if quantities_equal(qty.value_mg, structured_strength.value_mg, rel_tol, abs_tol):
                    continue

                # Only compare non-formulation numbers when sentence explicitly anchors suspect product
                if not qty.is_formulation_strength and product_name not in s_low:
                    continue

                # Avoid duplicating the exact same mismatch across narrative + source once captured per unit
                dedup_key = f"{unit.doc_id or 'narr'}|{qty.format_mg()}"
                if dedup_key in seen_values:
                    continue
                seen_values.add(dedup_key)

                is_ocr, factor = detect_ocr_magnitude_ratio(structured_strength.value_mg, qty.value_mg, config)
                tags: list[str] = []
                uncertain_bits: list[str] = [
                    "The source passage is evidence to investigate, not necessarily authoritative (a later correction or titration may apply)."
                ]
                if is_ocr and factor:
                    tags.append("possible_ocr_zero_shift")
                    uncertain_bits.append(
                        f"Values differ by exactly {factor} ({structured_strength.format_mg()} vs {qty.format_mg()}), "
                        "which is consistent with a decimal/zero-drop or OCR error."
                    )
                if qty.is_range:
                    tags.append("dose_range")

                findings.append(
                    make_finding(
                        check_id="C1",
                        case_id=case.case_id,
                        config=config,
                        what_was_found=(
                            f"Suspect product '{case.suspect_product.name.strip()}' strength is recorded as "
                            f"{structured_strength.format_mg()}, while text states '{qty.raw_text}' ({qty.format_mg()})."
                        ),
                        why_flagged=(
                            "Both values are valid standalone strengths so format checks pass, but they conflict "
                            "and can distort calculated exposure and causality assessment."
                        ),
                        where_evidence_is=(
                            f"Case field suspect_product.strength (v{case.version}) vs {unit.location}: "
                            f"\"{sent.text}\""
                        ),
                        what_remains_uncertain=" ".join(uncertain_bits),
                        what_needs_review=(
                            f"Confirm the actual strength of {case.suspect_product.name.strip()} and whether "
                            "derived daily dose, narrative, and clinical assessment require updating."
                        ),
                        evidence_spans=(
                            EvidenceSpan(location="suspect_product.strength", quote=case.suspect_product.strength or "", version=case.version),
                            EvidenceSpan(location=unit.location, quote=sent.text, doc_id=unit.doc_id, page=unit.page),
                        ),
                        uncertainty_tags=tuple(tags),
                    )
                )
    return findings
