"""Execution pipeline coordinating single-case and batch SafetyLens checks."""

from __future__ import annotations

import time
from dataclasses import dataclass

from safetylens.checks import BATCH_CHECKS, SINGLE_CASE_CHECKS
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, Finding, LabelRef
from safetylens.scoring import SEVERITY_RANK


@dataclass(frozen=True)
class RunResult:
    findings: list[Finding]
    cases_checked: int
    elapsed_ms: float

    @property
    def ms_per_case(self) -> float:
        return self.elapsed_ms / max(1, self.cases_checked)


def _filter_and_sort(findings: list[Finding], config: AppConfig) -> list[Finding]:
    min_rank = SEVERITY_RANK.get(config.filters.min_severity.upper(), 1)
    kept = [f for f in findings if SEVERITY_RANK.get(f.severity, 1) >= min_rank]
    kept.sort(key=lambda f: (-f.risk_score, f.case_id, f.check_id))
    return kept


def run_case(
    case: CaseRecord,
    config: AppConfig,
    labels: tuple[LabelRef, ...] = (),
) -> RunResult:
    """Run all enabled single-case checks (plus single-case C9 portion) on one ICSR."""
    t0 = time.perf_counter()
    enabled = set(config.filters.enabled_checks)
    findings: list[Finding] = []

    for check_id, fn in SINGLE_CASE_CHECKS.items():
        if check_id in enabled:
            findings.extend(fn(case, config, labels))

    if "C9" in enabled:
        findings.extend(BATCH_CHECKS["C9"]([case], config, labels))
    if "C10" in enabled:
        findings.extend(BATCH_CHECKS["C10"]([case], config, labels))

    elapsed = (time.perf_counter() - t0) * 1000.0
    return RunResult(findings=_filter_and_sort(findings, config), cases_checked=1, elapsed_ms=elapsed)


def run_batch(
    cases: list[CaseRecord],
    config: AppConfig,
    labels: tuple[LabelRef, ...] = (),
) -> RunResult:
    """Run all enabled single-case and cross-case batch checks across a collection of ICSRs."""
    t0 = time.perf_counter()
    enabled = set(config.filters.enabled_checks)
    findings: list[Finding] = []

    for case in cases:
        for check_id, fn in SINGLE_CASE_CHECKS.items():
            if check_id in enabled:
                findings.extend(fn(case, config, labels))

    for check_id, fn in BATCH_CHECKS.items():
        if check_id in enabled:
            findings.extend(fn(cases, config, labels))

    elapsed = (time.perf_counter() - t0) * 1000.0
    return RunResult(findings=_filter_and_sort(findings, config), cases_checked=len(cases), elapsed_ms=elapsed)
