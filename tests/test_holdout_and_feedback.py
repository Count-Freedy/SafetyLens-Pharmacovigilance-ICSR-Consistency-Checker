"""Hold-out paraphrased tests plus feedback loop, HTML workbench, LLM hook, and CLI tests."""

from pathlib import Path

from main import main
from safetylens.config import LLMExplainerConfig, load_config
from safetylens.engine import run_batch, run_case
from safetylens.feedback import compute_rule_health, load_feedback, record_feedback
from safetylens.html_report import write_html_report
from safetylens.llm_hook import polish_review_question
from safetylens.models import (
    CaseRecord,
    EventInfo,
    PatientInfo,
    ProductInfo,
    SourceDoc,
    load_cases_from_dir,
    load_labels,
)

CFG = load_config("config.toml")
LABELS = load_labels(CFG.paths.labels_file)


def test_holdout_paraphrased_cases():
    # Paraphrased q12h frequency mismatch + decimal dose check (0.25 mg x 4 != 2 mg)
    c_freq_dose = CaseRecord(
        case_id="HO-001",
        version=1,
        jurisdiction="EU",
        assessment_date="2026-10-05",
        patient=PatientInfo(age=50, sex="male"),
        suspect_product=ProductInfo(
            name="Product X",
            strength="0.25 mg",
            dose_per_intake="0.25 mg",
            frequency_text="once daily",
            daily_dose="2 mg",
            start_date="2026-10-01",
        ),
        concomitant_products=(),
        events=(EventInfo(coded_term="Rash", onset_date="2026-10-03", outcome="recovered"),),
        narrative="Male patient received Product X 0.25 mg q12h starting 01/10/2026. Symptoms persisted at follow-up.",
        source_documents=(),
    )
    res = run_case(c_freq_dose, CFG, LABELS)
    assert {"C3", "C4", "C6"}.issubset({f.check_id for f in res.findings})

    # Paraphrased negated ED visit without admission -> must NOT trigger C5
    c_neg = CaseRecord(
        case_id="HO-002",
        version=1,
        jurisdiction="EU",
        assessment_date="2026-10-10",
        patient=PatientInfo(age=33, sex="female"),
        suspect_product=ProductInfo(
            name="Product Y",
            strength="1 mg",
            dose_per_intake="1 mg",
            frequency_text="once daily",
            daily_dose="1 mg",
            start_date="2026-10-01",
        ),
        concomitant_products=(),
        events=(EventInfo(coded_term="Rash", onset_date="2026-10-05", seriousness_hospitalisation=False, outcome="unknown"),),
        narrative="Started Product Y 1000 μg tablet once daily on 01/10/2026. Rash appeared 05 Oct 2026. Hospitalisation was not needed.",
        source_documents=(
            SourceDoc(
                doc_id="DOC-HO-2",
                doc_type="note",
                date="2026-10-06",
                page=1,
                text="Patient declined inpatient stay; hospitalisation was ruled out.",
            ),
        ),
    )
    res_neg = run_case(c_neg, CFG, LABELS)
    assert res_neg.findings == []


def test_feedback_loop_and_noisy_rule_alert(tmp_path: Path):
    fb_file = tmp_path / "feedback.jsonl"
    record_feedback(feedback_path=fb_file, case_id="A", check_id="C8", finding_hash="h1", decision="dismissed", reviewer_note="covered by parent term")
    record_feedback(feedback_path=fb_file, case_id="B", check_id="C8", finding_hash="h2", decision="dismissed")
    record_feedback(feedback_path=fb_file, case_id="C", check_id="C8", finding_hash="h3", decision="confirmed")
    # Re-review h3 as dismissed? Keep confirmed -> 1/3 = 0.333 < 0.60 => NOISY_REVIEW_THRESHOLD
    record_feedback(feedback_path=fb_file, case_id="D", check_id="C5", finding_hash="h4", decision="confirmed")

    recs = load_feedback(fb_file)
    assert len(recs) == 4
    df = compute_rule_health(recs, CFG)
    c8_row = df[df["check_id"] == "C8"].iloc[0]
    c5_row = df[df["check_id"] == "C5"].iloc[0]
    assert c8_row["health_status"] == "NOISY_REVIEW_THRESHOLD"
    assert abs(float(c8_row["reviewer_precision"]) - (1 / 3)) < 0.01
    assert c5_row["health_status"] == "INSUFFICIENT_DATA"


def test_llm_hook_disabled_by_default_and_preserves_invariants():
    cases = load_cases_from_dir(CFG.paths.cases_dir)
    finding = run_batch(cases, CFG, LABELS).findings[0]
    assert CFG.llm_explainer.enabled is False
    untouched = polish_review_question(finding, CFG.llm_explainer, lambda f, k: "SHOULD NOT RUN")
    assert untouched == finding

    # Even if enabled without env var, stays safe no-op
    enabled_cfg = LLMExplainerConfig(enabled=True, provider="custom", model="test", api_key_env_var="MISSING_KEY_XYZ")
    assert polish_review_question(finding, enabled_cfg, lambda f, k: "NEW") == finding


def test_html_workbench_export_and_cli_smoke(tmp_path: Path):
    cases = load_cases_from_dir(CFG.paths.cases_dir)
    result = run_batch(cases, CFG, LABELS)
    out = write_html_report(result, cases, LABELS, tmp_path / "review.html")
    content = out.read_text(encoding="utf-8")
    assert "SafetyLens — Pre-Lock ICSR Review Workbench" in content
    assert "Export Feedback JSONL" in content
    assert "timeline-svg" in content

    json_out = tmp_path / "out.json"
    csv_out = tmp_path / "out.csv"
    rc = main(["batch", "--json-out", str(json_out), "--csv-out", str(csv_out)])
    assert rc == 0
    assert json_out.exists() and csv_out.exists()
