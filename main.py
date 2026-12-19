"""SafetyLens CLI entry point."""

from __future__ import annotations

import argparse
from pathlib import Path

from safetylens.config import load_config
from safetylens.e2b_loader import load_case_any
from safetylens.engine import run_batch, run_case
from safetylens.evaluation import evaluate_manifest, write_evaluation_doc
from safetylens.feedback import compute_rule_health, load_feedback, record_feedback
from safetylens.html_report import write_html_report
from safetylens.models import load_cases_from_dir, load_labels
from safetylens.readiness import compute_readiness, readiness_to_dataframe
from safetylens.reporting import format_console_report, write_csv_report, write_json_report
from safetylens.stress_test import render_stress_markdown, run_stress_tests


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="safetylens",
        description="Pre-lock, explainable quality review engine for Individual Case Safety Reports (ICSRs).",
    )
    parser.add_argument("--config", default="config.toml", help="Path to TOML configuration file.")
    sub = parser.add_subparsers(dest="command", required=True)

    p_check = sub.add_parser("check", help="Run consistency checks on a single case JSON or ICH E2B(R3) XML.")
    p_check.add_argument("case_file", help="Path to the case JSON or XML file.")
    p_check.add_argument("--json-out", help="Optional path to export findings JSON.")
    p_check.add_argument("--csv-out", help="Optional path to export findings CSV.")
    p_check.add_argument("--html-out", help="Optional path to export interactive HTML workbench.")
    p_check.add_argument("--strict", action="store_true", help="Exit with code 2 if status is HOLD_BEFORE_LOCK.")

    p_batch = sub.add_parser("batch", help="Run single-case and cross-case checks on all cases in a folder.")
    p_batch.add_argument("--cases-dir", help="Override configured cases directory.")
    p_batch.add_argument("--json-out", help="Optional path to export findings JSON.")
    p_batch.add_argument("--csv-out", help="Optional path to export findings CSV.")
    p_batch.add_argument("--html-out", help="Optional path to export interactive HTML workbench.")
    p_batch.add_argument("--strict", action="store_true", help="Exit with code 2 if any case is HOLD_BEFORE_LOCK.")

    p_ready = sub.add_parser("readiness", help="Print Completeness vs Consistency pre-lock readiness gate table.")
    p_ready.add_argument("--cases-dir", help="Override configured cases directory.")
    p_ready.add_argument("--strict", action="store_true", help="Exit with code 2 if any case is HOLD_BEFORE_LOCK.")

    p_eval = sub.add_parser("eval", help="Evaluate SafetyLens against the manifest benchmark.")
    p_eval.add_argument("--runs", type=int, default=50, help="Batch repetitions for latency benchmarking.")
    p_eval.add_argument("--write-doc", action="store_true", help="Write metrics (plus stress test) to docs/EVALUATION.md.")

    p_stress = sub.add_parser("stress", help="Run adversarial noise-channel and low-prevalence stress tests.")
    p_stress.add_argument("--write-doc", action="store_true", help="Append stress-test results to docs/EVALUATION.md.")

    p_fb = sub.add_parser("feedback", help="Record a reviewer disposition without mutating case data.")
    p_fb.add_argument("--case-id", required=True)
    p_fb.add_argument("--check-id", required=True)
    p_fb.add_argument("--finding-hash", required=True)
    p_fb.add_argument("--decision", required=True, choices=["confirmed", "dismissed", "needs_followup"])
    p_fb.add_argument("--note", default="")

    sub.add_parser("health", help="Show per-rule reviewer precision and noisy-rule alerts.")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    config = load_config(args.config)
    labels = load_labels(config.paths.labels_file)

    if args.command == "check":
        case = load_case_any(Path(args.case_file))
        result = run_case(case, config, labels)
        print(format_console_report(result))
        rd = compute_readiness([case], result.findings, config)[0]
        print(
            f"\nPre-Lock Readiness: {rd.status} | Completeness: {rd.completeness_score:.2f} "
            f"| Consistency: {rd.consistency_score}/100 | Missing: {', '.join(rd.missing_fields) or 'none'}"
        )
        if args.json_out:
            write_json_report(result, args.json_out)
        if args.csv_out:
            write_csv_report(result, args.csv_out)
        if args.html_out:
            out = write_html_report(result, [case], labels, args.html_out, config=config)
            print(f"Wrote interactive HTML report to {out}")
        if args.strict and rd.status == "HOLD_BEFORE_LOCK":
            return 2
        return 0

    if args.command == "batch":
        cases_dir = Path(args.cases_dir) if args.cases_dir else config.paths.cases_dir
        cases = load_cases_from_dir(cases_dir)
        result = run_batch(cases, config, labels)
        print(format_console_report(result))
        items = compute_readiness(cases, result.findings, config)
        holds = sum(1 for r in items if r.status == "HOLD_BEFORE_LOCK")
        if args.json_out:
            write_json_report(result, args.json_out)
        if args.csv_out:
            write_csv_report(result, args.csv_out)
        if args.html_out:
            out = write_html_report(result, cases, labels, args.html_out, config=config)
            print(f"\nWrote interactive HTML report to {out}")
        if args.strict and holds > 0:
            return 2
        return 0

    if args.command == "readiness":
        cases_dir = Path(args.cases_dir) if args.cases_dir else config.paths.cases_dir
        cases = load_cases_from_dir(cases_dir)
        result = run_batch(cases, config, labels)
        items = compute_readiness(cases, result.findings, config)
        print(readiness_to_dataframe(items).to_string(index=False))
        holds = sum(1 for r in items if r.status == "HOLD_BEFORE_LOCK")
        if args.strict and holds > 0:
            return 2
        return 0

    if args.command == "eval":
        report = evaluate_manifest(config, latency_runs=args.runs)
        print(
            f"SafetyLens Eval | Cases: {report.total_cases} | "
            f"Micro P/R/F1/F2: {report.micro_precision:.3f}/{report.micro_recall:.3f}/"
            f"{report.micro_f1:.3f}/{report.micro_f2:.3f} | "
            f"Clean FPR: {report.clean_fpr * 100:.1f}% | "
            f"Latency: {report.avg_ms_per_case:.3f} ms/case (p95 {report.p95_ms_per_case:.3f} ms)"
        )
        print(report.metrics_df.to_string(index=False))
        if report.mismatches:
            print("\nMismatches:")
            for mm in report.mismatches:
                print(" -", mm)
        if args.write_doc:
            out = write_evaluation_doc(report, config.paths.evaluation_doc, latency_runs=args.runs)
            stress = run_stress_tests(config)
            with out.open("a", encoding="utf-8") as fh:
                fh.write("\n" + render_stress_markdown(stress))
            print(f"\nWrote evaluation + stress-test report to {out}")
        return 0 if not report.mismatches else 1

    if args.command == "stress":
        stress = run_stress_tests(config)
        print(stress.channels_df.to_string(index=False))
        print(
            f"\nLow-prevalence ({stress.low_prev_total} cases, {stress.low_prev_positive_cases} defective): "
            f"TP={stress.low_prev_tp_cases} FP={stress.low_prev_fp_cases} FN={stress.low_prev_fn_cases} | "
            f"P={stress.low_prev_precision:.3f} R={stress.low_prev_recall:.3f} FPR={stress.low_prev_fpr*100:.1f}%"
        )
        if stress.missed_examples:
            print("\nExposed failure modes:")
            for ex in stress.missed_examples[:10]:
                print(" -", ex)
        if args.write_doc:
            doc_path = config.paths.evaluation_doc
            existing = doc_path.read_text(encoding="utf-8") if doc_path.exists() else ""
            marker = "## Adversarial Stress Test"
            base = existing.split(marker, 1)[0].rstrip()
            doc_path.write_text(base + "\n\n" + render_stress_markdown(stress), encoding="utf-8")
            print(f"\nUpdated stress-test section in {doc_path}")
        return 0

    if args.command == "feedback":
        rec = record_feedback(
            feedback_path=config.paths.feedback_file,
            case_id=args.case_id,
            check_id=args.check_id,
            finding_hash=args.finding_hash,
            decision=args.decision,
            reviewer_note=args.note,
        )
        print(f"Recorded {rec.decision} for {rec.check_id} / {rec.case_id} (#{rec.finding_hash})")
        return 0

    if args.command == "health":
        df = compute_rule_health(load_feedback(config.paths.feedback_file), config)
        if df.empty:
            print("No reviewer feedback recorded yet.")
        else:
            print(df.to_string(index=False))
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
