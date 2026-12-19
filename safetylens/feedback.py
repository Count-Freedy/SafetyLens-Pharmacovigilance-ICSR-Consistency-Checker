"""Append-only human-in-the-loop feedback store and per-rule precision health analytics."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from safetylens.config import AppConfig
from safetylens.models import FeedbackRecord

VALID_DECISIONS = {"confirmed", "dismissed", "needs_followup"}


def record_feedback(
    *,
    feedback_path: str | Path,
    case_id: str,
    check_id: str,
    finding_hash: str,
    decision: str,
    reviewer_note: str = "",
) -> FeedbackRecord:
    """Append a single human disposition without mutating any source case."""
    norm = decision.strip().lower()
    if norm not in VALID_DECISIONS:
        raise ValueError(f"Invalid decision {decision!r}; expected one of {sorted(VALID_DECISIONS)}")

    rec = FeedbackRecord(
        timestamp=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        case_id=case_id.strip(),
        check_id=check_id.strip().upper(),
        finding_hash=finding_hash.strip(),
        decision=norm,
        reviewer_note=reviewer_note.strip(),
    )
    path = Path(feedback_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(rec.to_dict(), ensure_ascii=False) + "\n")
    return rec


def load_feedback(feedback_path: str | Path) -> list[FeedbackRecord]:
    """Load all logged reviewer feedback entries from JSONL."""
    path = Path(feedback_path)
    if not path.exists():
        return []
    records: list[FeedbackRecord] = []
    with path.open("r", encoding="utf-8") as fh:
        for line in fh:
            raw = line.strip()
            if not raw:
                continue
            item = json.loads(raw)
            records.append(FeedbackRecord(**item))
    return records


def compute_rule_health(records: list[FeedbackRecord], config: AppConfig) -> pd.DataFrame:
    """Aggregate reviewer precision per check and flag noisy rules needing threshold review."""
    columns = [
        "check_id",
        "total_reviews",
        "confirmed",
        "dismissed",
        "needs_followup",
        "reviewer_precision",
        "health_status",
    ]
    if not records:
        return pd.DataFrame(columns=columns)

    # Keep latest decision per finding_hash so re-reviews overwrite prior state logically
    latest: dict[str, FeedbackRecord] = {}
    for rec in records:
        latest[rec.finding_hash] = rec

    grouped: dict[str, dict[str, int]] = {}
    for rec in latest.values():
        stats = grouped.setdefault(rec.check_id, {"confirmed": 0, "dismissed": 0, "needs_followup": 0})
        if rec.decision in stats:
            stats[rec.decision] += 1

    min_n = config.thresholds.min_feedback_for_health_alert
    threshold = config.thresholds.noisy_rule_precision_threshold
    rows = []
    for chk in sorted(grouped.keys()):
        st = grouped[chk]
        decisive = st["confirmed"] + st["dismissed"]
        total = decisive + st["needs_followup"]
        precision = st["confirmed"] / decisive if decisive > 0 else None
        if decisive < min_n:
            status = "INSUFFICIENT_DATA"
        elif precision is not None and precision < threshold:
            status = "NOISY_REVIEW_THRESHOLD"
        else:
            status = "HEALTHY"
        rows.append(
            {
                "check_id": chk,
                "total_reviews": total,
                "confirmed": st["confirmed"],
                "dismissed": st["dismissed"],
                "needs_followup": st["needs_followup"],
                "reviewer_precision": round(precision, 3) if precision is not None else None,
                "health_status": status,
            }
        )
    return pd.DataFrame(rows, columns=columns)
