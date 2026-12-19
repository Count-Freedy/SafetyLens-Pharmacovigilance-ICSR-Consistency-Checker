"""Full-pipeline tests for checks C8-C15, CLI reporting, and manifest evaluation."""

from pathlib import Path

import pytest

from safetylens.checks import BATCH_CHECKS, SINGLE_CASE_CHECKS
from safetylens.config import load_config
from safetylens.engine import run_batch, run_case
from safetylens.evaluation import evaluate_manifest
from safetylens.models import load_case, load_cases_from_dir, load_labels
from safetylens.reporting import findings_to_dataframe

CFG = load_config("config.toml")
LABELS = load_labels(CFG.paths.labels_file)
CASES_DIR = Path("data/cases")


@pytest.mark.parametrize("clean_file", ["clean_01.json", "clean_02.json", "clean_03.json"])
def test_all_15_checks_zero_findings_on_clean_cases(clean_file: str):
    case = load_case(CASES_DIR / clean_file)
    res = run_case(case, CFG, LABELS)
    assert res.findings == [], f"Unexpected findings on {clean_file}: {res.findings}"


def test_c8_uncoded_symptom_ignores_negation():
    case = load_case(CASES_DIR / "case_02_uncoded_symptom.json")
    findings = SINGLE_CASE_CHECKS["C8"](case, CFG, LABELS)
    assert len(findings) == 1
    assert findings[0].check_id == "C8"
    assert "pruritus" in findings[0].what_was_found.lower()


def test_c9_dechallenge_history_and_peer_causality():
    ca = load_case(CASES_DIR / "case_07a_comparable_a.json")
    cb = load_case(CASES_DIR / "case_07b_causality_mismatch.json")
    findings = BATCH_CHECKS["C9"]([ca, cb], CFG, LABELS)
    assert [f.case_id for f in findings] == ["ICSR-107B"]
    assert "ICSR-107A" in findings[0].related_case_ids


def test_c10_label_effective_window_and_jurisdiction_guard():
    c1 = load_case(CASES_DIR / "case_08a_label_ref.json")
    c2 = load_case(CASES_DIR / "case_08b_label_mismatch.json")
    cus = load_case(CASES_DIR / "edge_legit_comed_and_label.json")
    findings = BATCH_CHECKS["C10"]([c1, c2, cus], CFG, LABELS)
    # Only EU case citing future v3.0 label is flagged; US v3.0-US is legitimately valid!
    assert [f.case_id for f in findings] == ["ICSR-108B"]
    assert findings[0].related_case_ids == ("ICSR-108A",)


def test_c11_label_regimen_and_indication():
    case = load_case(CASES_DIR / "case_09_label_regimen.json")
    findings = SINGLE_CASE_CHECKS["C11"](case, CFG, LABELS)
    assert len(findings) == 1
    assert "3500" in findings[0].what_was_found
    assert "weight loss" in findings[0].what_was_found.lower()


def test_c12_partial_followup_propagation():
    case = load_case(CASES_DIR / "case_10_partial_followup.json")
    findings = SINGLE_CASE_CHECKS["C12"](case, CFG, LABELS)
    assert len(findings) == 1
    text = findings[0].what_was_found.lower()
    assert "product m" in text and "dose change" in text and "outcome unknown" in text


def test_c13_age_transposition():
    case = load_case(CASES_DIR / "case_11_age_mismatch.json")
    findings = SINGLE_CASE_CHECKS["C13"](case, CFG, LABELS)
    assert len(findings) == 1
    assert "possible_digit_transposition" in findings[0].uncertainty_tags


def test_c14_fuzzy_duplicate_pair():
    a = load_case(CASES_DIR / "case_12a_duplicate_a.json")
    b = load_case(CASES_DIR / "case_12b_duplicate_b.json")
    findings = BATCH_CHECKS["C14"]([a, b], CFG, LABELS)
    assert {f.case_id for f in findings} == {"DUP-001A", "DUP-001B"}


def test_c15_traceability_contradiction():
    case = load_case(CASES_DIR / "case_13_traceability_gap.json")
    findings = SINGLE_CASE_CHECKS["C15"](case, CFG, LABELS)
    assert len(findings) == 1
    assert "chronic kidney disease" in findings[0].what_was_found.lower()


def test_full_batch_and_manifest_evaluation():
    cases = load_cases_from_dir(CASES_DIR)
    res = run_batch(cases, CFG, LABELS)
    df = findings_to_dataframe(res.findings)
    assert not df.empty

    report = evaluate_manifest(CFG, latency_runs=5)
    assert report.mismatches == [], f"Manifest mismatches: {report.mismatches}"
    assert report.clean_fpr == 0.0
    assert report.micro_f1 == 1.0
    assert report.avg_ms_per_case < 10.0
