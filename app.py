"""Optional interactive Streamlit workbench for SafetyLens (run: streamlit run app.py)."""

from __future__ import annotations

import streamlit as st

from safetylens.config import load_config
from safetylens.engine import run_batch
from safetylens.feedback import compute_rule_health, load_feedback, record_feedback
from safetylens.models import load_cases_from_dir, load_labels

st.set_page_config(page_title="SafetyLens ICSR Review", layout="wide")
st.title("SafetyLens — Pre-Lock ICSR Review Workbench")
st.caption("Read-only decision support · Five-part explainable findings · Human-in-the-loop feedback")

config = load_config("config.toml")
cases = load_cases_from_dir(config.paths.cases_dir)
labels = load_labels(config.paths.labels_file)
result = run_batch(cases, config, labels)

c1, c2, c3, c4 = st.columns(4)
c1.metric("Cases Checked", result.cases_checked)
c2.metric("Findings", len(result.findings))
c3.metric("Critical", sum(1 for f in result.findings if f.severity == "CRITICAL"))
c4.metric("Latency", f"{result.ms_per_case:.2f} ms/case")

tab_queue, tab_health = st.tabs(["Review Queue", "Rule Health"])

with tab_queue:
    sev_filter = st.multiselect(
        "Severity",
        ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
        default=["CRITICAL", "HIGH", "MEDIUM", "LOW"],
    )
    chk_options = sorted({f.check_id for f in result.findings})
    chk_filter = st.multiselect("Checks", chk_options, default=chk_options)

    for f in result.findings:
        if f.severity not in sev_filter or f.check_id not in chk_filter:
            continue
        with st.expander(f"[{f.severity} | {f.risk_score}/100] {f.check_id} — Case {f.case_id} (#{f.finding_hash})", expanded=f.severity == "CRITICAL"):
            st.markdown(f"**1. What was found:** {f.what_was_found}")
            st.markdown(f"**2. Why flagged:** {f.why_flagged}")
            st.markdown(f"**3. Where the evidence is:** {f.where_evidence_is}")
            st.markdown(f"**4. What remains uncertain:** {f.what_remains_uncertain}")
            st.markdown(f"**5. What needs review:** {f.what_needs_review}")
            if f.uncertainty_tags:
                st.caption("Tags: " + ", ".join(f.uncertainty_tags))
            note = st.text_input("Reviewer note (optional)", key=f"note_{f.finding_hash}")
            b1, b2, b3 = st.columns(3)
            if b1.button("Confirm", key=f"conf_{f.finding_hash}"):
                record_feedback(
                    feedback_path=config.paths.feedback_file,
                    case_id=f.case_id,
                    check_id=f.check_id,
                    finding_hash=f.finding_hash,
                    decision="confirmed",
                    reviewer_note=note,
                )
                st.success("Logged: confirmed")
            if b2.button("Dismiss", key=f"dism_{f.finding_hash}"):
                record_feedback(
                    feedback_path=config.paths.feedback_file,
                    case_id=f.case_id,
                    check_id=f.check_id,
                    finding_hash=f.finding_hash,
                    decision="dismissed",
                    reviewer_note=note,
                )
                st.warning("Logged: dismissed")
            if b3.button("Needs Follow-Up", key=f"fu_{f.finding_hash}"):
                record_feedback(
                    feedback_path=config.paths.feedback_file,
                    case_id=f.case_id,
                    check_id=f.check_id,
                    finding_hash=f.finding_hash,
                    decision="needs_followup",
                    reviewer_note=note,
                )
                st.info("Logged: needs_followup")

with tab_health:
    records = load_feedback(config.paths.feedback_file)
    health_df = compute_rule_health(records, config)
    if health_df.empty:
        st.info("No reviewer feedback logged yet.")
    else:
        st.dataframe(health_df, use_container_width=True)
