"""Five-part console, JSON, and tabular CSV reporting helpers."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from safetylens.engine import RunResult
from safetylens.models import Finding


def findings_to_dataframe(findings: list[Finding]) -> pd.DataFrame:
    """Convert emitted findings into a structured pandas DataFrame."""
    columns = [
        "finding_hash",
        "case_id",
        "check_id",
        "severity",
        "risk_score",
        "what_was_found",
        "why_flagged",
        "where_evidence_is",
        "what_remains_uncertain",
        "what_needs_review",
        "uncertainty_tags",
        "related_case_ids",
    ]
    rows = [
        {
            "finding_hash": f.finding_hash,
            "case_id": f.case_id,
            "check_id": f.check_id,
            "severity": f.severity,
            "risk_score": f.risk_score,
            "what_was_found": f.what_was_found,
            "why_flagged": f.why_flagged,
            "where_evidence_is": f.where_evidence_is,
            "what_remains_uncertain": f.what_remains_uncertain,
            "what_needs_review": f.what_needs_review,
            "uncertainty_tags": ",".join(f.uncertainty_tags),
            "related_case_ids": ",".join(f.related_case_ids),
        }
        for f in findings
    ]
    return pd.DataFrame(rows, columns=columns)


def format_console_report(result: RunResult) -> str:
    """Render a clean human-readable five-part review report."""
    lines = [
        "=" * 76,
        f"SafetyLens Pre-Lock Quality Review  |  Cases: {result.cases_checked}  |  "
        f"Findings: {len(result.findings)}  |  {result.elapsed_ms:.2f} ms "
        f"({result.ms_per_case:.2f} ms/case)",
        "=" * 76,
    ]
    if not result.findings:
        lines.append("No potential quality discrepancies flagged.")
        return "\n".join(lines)

    for finding in result.findings:
        lines.append("")
        lines.append(finding.format_five_part().rstrip())
    return "\n".join(lines)


def write_json_report(result: RunResult, output_path: str | Path) -> Path:
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "cases_checked": result.cases_checked,
        "findings_count": len(result.findings),
        "elapsed_ms": round(result.elapsed_ms, 3),
        "ms_per_case": round(result.ms_per_case, 3),
        "findings": [f.to_dict() for f in result.findings],
    }
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return path


def write_csv_report(result: RunResult, output_path: str | Path) -> Path:
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    df = findings_to_dataframe(result.findings)
    df.to_csv(path, index=False, encoding="utf-8")
    return path
