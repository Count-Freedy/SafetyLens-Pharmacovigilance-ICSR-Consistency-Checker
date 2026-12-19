"""Risk-based scoring, severity classification, and OCR/transposition heuristics."""

from __future__ import annotations

from decimal import Decimal

from safetylens.config import AppConfig
from safetylens.models import EvidenceSpan, Finding

SEVERITY_RANK = {"LOW": 1, "MEDIUM": 2, "HIGH": 3, "CRITICAL": 4}


def compute_risk_score(check_id: str, config: AppConfig, boost: int = 0) -> tuple[int, str]:
    """Compute weighted 0-100 risk score and severity band from config."""
    safety, regulatory, quality = config.check_risk_profiles.get(check_id, (50, 50, 50))
    w = config.risk_weights
    raw = safety * w.patient_safety + regulatory * w.regulatory_compliance + quality * w.case_quality
    score = max(0, min(100, round(raw + boost)))

    bands = config.severity_bands
    if score >= bands.critical:
        severity = "CRITICAL"
    elif score >= bands.high:
        severity = "HIGH"
    elif score >= bands.medium:
        severity = "MEDIUM"
    else:
        severity = "LOW"
    return score, severity


def is_digit_transposition(a: str | int, b: str | int) -> bool:
    """Return True if two strings/integers differ by swapping two adjacent digits."""
    sa, sb = str(a).strip(), str(b).strip()
    if len(sa) != len(sb) or sa == sb or len(sa) < 2:
        return False
    if not (sa.isdigit() and sb.isdigit()):
        return False
    diffs = [i for i in range(len(sa)) if sa[i] != sb[i]]
    return (
        len(diffs) == 2
        and diffs[1] == diffs[0] + 1
        and sa[diffs[0]] == sb[diffs[1]]
        and sa[diffs[1]] == sb[diffs[0]]
    )


def detect_ocr_magnitude_ratio(
    val_a: Decimal,
    val_b: Decimal,
    config: AppConfig,
) -> tuple[bool, str | None]:
    """Detect decimal-shift/zero-drop ratios (e.g., 50 mg vs 5 mg -> 10x)."""
    if val_a <= 0 or val_b <= 0:
        return False, None
    ratio = float(val_a / val_b)
    tol = config.thresholds.ocr_ratio_tolerance
    for cand in config.thresholds.ocr_ratio_candidates:
        if abs(ratio - cand) <= tol * cand:
            factor_label = f"{int(cand)}x" if cand >= 1 else f"1/{int(round(1 / cand))}x"
            return True, factor_label
    return False, None


def make_finding(
    *,
    check_id: str,
    case_id: str,
    config: AppConfig,
    what_was_found: str,
    why_flagged: str,
    where_evidence_is: str,
    what_remains_uncertain: str,
    what_needs_review: str,
    evidence_spans: tuple[EvidenceSpan, ...] = (),
    uncertainty_tags: tuple[str, ...] = (),
    related_case_ids: tuple[str, ...] = (),
    risk_boost: int = 0,
) -> Finding:
    """Build a scored, immutable five-part Finding."""
    score, severity = compute_risk_score(check_id, config, boost=risk_boost)
    return Finding(
        check_id=check_id,
        case_id=case_id,
        severity=severity,
        risk_score=score,
        what_was_found=what_was_found,
        why_flagged=why_flagged,
        where_evidence_is=where_evidence_is,
        what_remains_uncertain=what_remains_uncertain,
        what_needs_review=what_needs_review,
        evidence_spans=evidence_spans,
        uncertainty_tags=uncertainty_tags,
        related_case_ids=related_case_ids,
    )
