"""Tests for v0.2 upgrades: Readiness Gate, ICH E2B(R3) XML loader, Stress Tests, and --strict CLI."""

from pathlib import Path

from main import main
from safetylens.config import load_config
from safetylens.e2b_loader import load_case_any, load_e2b_xml, ucum_interval_to_frequency
from safetylens.engine import run_batch, run_case
from safetylens.html_report import write_html_report
from safetylens.models import load_cases_from_dir, load_labels
from safetylens.readiness import compute_readiness
from safetylens.stress_test import run_stress_tests

CFG = load_config("config.toml")
LABELS = load_labels(CFG.paths.labels_file)


def test_e2b_xml_loader_and_ucum_mapping():
    assert ucum_interval_to_frequency("1", "d") == "once daily"
    assert ucum_interval_to_frequency("0.5", "d") == "twice daily"
    assert ucum_interval_to_frequency("8", "h") == "three times daily"
    assert ucum_interval_to_frequency("6", "h") == "four times daily"

    xml_path = Path("data/e2b_samples/sample_e2b_r3_icsr.xml")
    case = load_e2b_xml(xml_path)
    assert case.case_id == "EU-SAFETYLENS-XML-001"
    assert case.suspect_product.frequency_text == "twice daily"
    assert case.events[0].outcome == "recovered"
    assert case.events[0].seriousness_hospitalisation is False

    res = run_case(case, CFG, LABELS)
    found_checks = {f.check_id for f in res.findings}
    assert {"C1", "C4", "C5", "C6", "C11"}.issubset(found_checks)
    assert load_case_any(xml_path).case_id == case.case_id


def test_readiness_separates_completeness_from_consistency():
    cases = load_cases_from_dir(CFG.paths.cases_dir)
    res = run_batch(cases, CFG, LABELS)
    items = {r.case_id: r for r in compute_readiness(cases, res.findings, CFG)}

    # Clean case: well-documented AND consistent -> READY_TO_LOCK
    assert items["CLN-001"].well_documented is True
    assert items["CLN-001"].consistency_score == 100
    assert items["CLN-001"].status == "READY_TO_LOCK"

    # Case 103: high completeness (1.0), yet CRITICAL hospitalisation miss -> HOLD_BEFORE_LOCK
    assert items["ICSR-103"].completeness_score == 1.0
    assert items["ICSR-103"].status == "HOLD_BEFORE_LOCK"
    assert items["ICSR-103"].consistency_score < 20


def test_stress_test_exposes_ocr_drops_and_preserves_spelling_invariance():
    report = run_stress_tests(CFG)
    by_ch = report.channels_df.set_index("channel")
    assert float(by_ch.loc["baseline", "f1"]) == 1.0
    assert float(by_ch.loc["uk_us_spelling", "f1"]) == 1.0
    # OCR character corruption should honestly lower recall below 1.0
    assert float(by_ch.loc["ocr_corruption", "recall"]) < 1.0
    assert report.low_prev_total == CFG.stress_test.low_prevalence_total
    assert report.low_prev_fpr == 0.0


def test_cli_strict_gate_and_quadrant_html(tmp_path: Path):
    # HOLD_BEFORE_LOCK case must exit 2 under --strict
    rc_hold = main(["check", "data/e2b_samples/sample_e2b_r3_icsr.xml", "--strict"])
    assert rc_hold == 2

    # Clean case must exit 0 under --strict
    rc_clean = main(["check", "data/cases/clean_01.json", "--strict"])
    assert rc_clean == 0

    cases = load_cases_from_dir(CFG.paths.cases_dir)
    res = run_batch(cases, CFG, LABELS)
    out = write_html_report(res, cases, LABELS, tmp_path / "workbench.html", config=CFG)
    html_text = out.read_text(encoding="utf-8")
    assert "Completeness vs. Consistency Quadrant" in html_text
    assert "HOLD_BEFORE_LOCK" in html_text
    assert "Hold Before Lock" in html_text
