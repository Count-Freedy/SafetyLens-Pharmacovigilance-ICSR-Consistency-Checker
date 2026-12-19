"""Orthogonal case completeness (vigiGrade-inspired) vs consistency readiness gate."""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, Finding


@dataclass(frozen=True)
class CaseReadiness:
    case_id: str
    completeness_score: float       # 0.0 - 1.0 (multiplicative vigiGrade-style penalties)
    well_documented: bool
    missing_fields: tuple[str, ...]
    consistency_score: int          # 0 - 100 (100 = zero discrepancies)
    max_finding_risk: int
    findings_count: int
    status: str                     # "READY_TO_LOCK" | "REVIEW_RECOMMENDED" | "HOLD_BEFORE_LOCK"
    triggered_checks: tuple[str, ...]


def compute_completeness(case: CaseRecord, config: AppConfig) -> tuple[float, tuple[str, ...]]:
    """Score structured completeness using multiplicative penalty factors from config."""
    rd = config.readiness
    score = 1.0
    missing: list[str] = []

    has_onset = any(ev.onset_date for ev in case.events)
    if not has_onset:
        score *= rd.penalty_missing_onset
        missing.append("onset_date")

    if case.patient.age is None:
        score *= rd.penalty_missing_age
        missing.append("age")

    if not case.patient.sex or case.patient.sex.strip().lower() == "unknown":
        score *= rd.penalty_missing_sex
        missing.append("sex")

    if not case.suspect_product.indication or case.suspect_product.indication.strip().lower() == "unknown":
        score *= rd.penalty_missing_indication
        missing.append("indication")

    has_outcome = bool(case.events) and any(
        ev.outcome and ev.outcome.strip().lower() not in {"unknown", ""} for ev in case.events
    )
    if not has_outcome:
        score *= rd.penalty_missing_outcome
        missing.append("outcome")

    if not (case.suspect_product.dose_per_intake or case.suspect_product.strength):
        score *= rd.penalty_missing_dose
        missing.append("dose")

    if not case.narrative or len(case.narrative.strip()) < 20:
        score *= rd.penalty_missing_narrative
        missing.append("narrative")

    return round(score, 3), tuple(missing)


def compute_readiness(
    cases: list[CaseRecord],
    findings: list[Finding],
    config: AppConfig,
) -> list[CaseReadiness]:
    """Compute orthogonal completeness, consistency, and pre-lock status per case."""
    by_case: dict[str, list[Finding]] = {c.case_id: [] for c in cases}
    for f in findings:
        by_case.setdefault(f.case_id, []).append(f)

    results: list[CaseReadiness] = []
    for case in cases:
        case_findings = by_case.get(case.case_id, [])
        completeness, missing = compute_completeness(case, config)
        max_risk = max((f.risk_score for f in case_findings), default=0)

        # Consistency penalizes worst finding strongly + modest extra penalty per additional distinct check
        distinct_checks = tuple(sorted({f.check_id for f in case_findings}))
        extra_penalty = max(0, len(distinct_checks) - 1) * 5
        consistency = max(0, min(100, 100 - max_risk - extra_penalty)) if case_findings else 100

        if max_risk >= config.readiness.hold_risk_threshold:
            status = "HOLD_BEFORE_LOCK"
        elif max_risk >= config.readiness.review_risk_threshold:
            status = "REVIEW_RECOMMENDED"
        else:
            status = "READY_TO_LOCK"

        results.append(
            CaseReadiness(
                case_id=case.case_id,
                completeness_score=completeness,
                well_documented=completeness >= config.readiness.well_documented_threshold,
                missing_fields=missing,
                consistency_score=consistency,
                max_finding_risk=max_risk,
                findings_count=len(case_findings),
                status=status,
                triggered_checks=distinct_checks,
            )
        )

    order = {"HOLD_BEFORE_LOCK": 0, "REVIEW_RECOMMENDED": 1, "READY_TO_LOCK": 2}
    results.sort(key=lambda r: (order.get(r.status, 3), -r.max_finding_risk, r.case_id))
    return results


def readiness_to_dataframe(items: list[CaseReadiness]) -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "case_id": r.case_id,
                "status": r.status,
                "completeness": r.completeness_score,
                "well_documented": r.well_documented,
                "consistency": r.consistency_score,
                "max_risk": r.max_finding_risk,
                "findings": r.findings_count,
                "checks": ",".join(r.triggered_checks),
                "missing_fields": ",".join(r.missing_fields),
            }
            for r in items
        ]
    )
