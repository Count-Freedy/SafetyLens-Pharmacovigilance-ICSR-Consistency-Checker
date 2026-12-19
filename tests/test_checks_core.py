"""Tests for core checks C1-C7: clean zero-finding baselines, positive detections, and hard negatives."""

from pathlib import Path

import pytest

from safetylens.checks import SINGLE_CASE_CHECKS
from safetylens.config import load_config
from safetylens.models import load_case

CFG = load_config("config.toml")
CASES_DIR = Path("data/cases")


def _run_core(filename: str) -> list:
    case = load_case(CASES_DIR / filename)
    findings = []
    for fn in SINGLE_CASE_CHECKS.values():
        findings.extend(fn(case, CFG, ()))
    return findings


@pytest.mark.parametrize("check_id", ["C1", "C2", "C3", "C4", "C5", "C6", "C7"])
@pytest.mark.parametrize("clean_file", ["clean_01.json", "clean_02.json", "clean_03.json"])
def test_each_check_clean_zero_findings(check_id: str, clean_file: str):
    case = load_case(CASES_DIR / clean_file)
    findings = SINGLE_CASE_CHECKS[check_id](case, CFG, ())
    assert findings == [], f"{check_id} raised unexpected findings on {clean_file}: {findings}"


@pytest.mark.parametrize(
    "edge_file",
    [
        "edge_negated_hospitalisation.json",
        "edge_ranges_and_units.json",
        "edge_date_formats_clean.json",
        "edge_legit_comed_and_label.json",
    ],
)
def test_hard_negatives_zero_core_findings(edge_file: str):
    assert _run_core(edge_file) == []


def test_c1_strength_mismatch_and_ocr_tag():
    findings = _run_core("case_01_strength_mismatch.json")
    assert {f.check_id for f in findings} == {"C1"}
    assert "possible_ocr_zero_shift" in findings[0].uncertainty_tags
    assert "10x" in findings[0].what_remains_uncertain


def test_c2_onset_date_conflict_and_transposition():
    findings = _run_core("case_04_onset_date_conflict.json")
    assert {f.check_id for f in findings} == {"C2"}
    tags = set().union(*(f.uncertainty_tags for f in findings))
    assert "possible_digit_transposition" in tags
    assert "partial_date" in tags


def test_c2_end_date_before_start():
    findings = _run_core("edge_date_end_before_start.json")
    assert {f.check_id for f in findings} == {"C2"}
    assert "implausible_sequence" in findings[0].uncertainty_tags


def test_c3_frequency_mismatch():
    findings = _run_core("case_05_frequency_mismatch.json")
    assert {f.check_id for f in findings} == {"C3"}


def test_c4_daily_dose_math_error():
    findings = _run_core("edge_daily_dose_math_error.json")
    assert {f.check_id for f in findings} == {"C4"}


def test_c5_and_c6_seriousness_and_outcome():
    findings = _run_core("case_03_seriousness_outcome.json")
    assert {f.check_id for f in findings} == {"C5", "C6"}
    c5 = next(f for f in findings if f.check_id == "C5")
    assert c5.severity == "CRITICAL"


def test_c7_stale_product_after_correction():
    findings = _run_core("case_06_stale_product.json")
    assert {f.check_id for f in findings} == {"C7"}
    # Narrative + causality_rationale + listedness_basis = 3 distinct locations
    assert len(findings[0].evidence_spans) == 3
    assert findings[0].severity == "CRITICAL"


def test_five_part_finding_contract():
    findings = _run_core("case_01_strength_mismatch.json")
    f = findings[0]
    assert all([f.what_was_found, f.why_flagged, f.where_evidence_is, f.what_remains_uncertain, f.what_needs_review])
    assert len(f.finding_hash) == 12
    formatted = f.format_five_part()
    for label in ("1. What was found:", "2. Why it was flagged:", "3. Where the evidence is:", "4. What remains uncertain:", "5. What needs review:"):
        assert label in formatted
