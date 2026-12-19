"""Adversarial perturbation stress test & low-prevalence alert-burden simulator.

Intentionally applies real-world noise channels that deterministic rules were NOT
hand-tuned for (OCR character swaps, casing/whitespace noise, UK/US spelling swaps,
frequency paraphrases, and a realistic 10%-prevalence batch) so limitations are measured
honestly instead of reporting only clean synthetic benchmark scores.
"""

from __future__ import annotations

import json
import random
import re
from dataclasses import dataclass, replace

import pandas as pd

from safetylens.config import AppConfig
from safetylens.engine import run_batch
from safetylens.models import CaseRecord, FollowUpInfo, SourceDoc, load_cases_from_dir, load_labels


@dataclass(frozen=True)
class StressChannelResult:
    channel: str
    cases_tested: int
    TP: int
    FP: int
    FN: int
    precision: float
    recall: float
    f1: float
    notes: str


@dataclass(frozen=True)
class StressTestReport:
    channels_df: pd.DataFrame
    low_prev_total: int
    low_prev_positive_cases: int
    low_prev_flagged_cases: int
    low_prev_tp_cases: int
    low_prev_fp_cases: int
    low_prev_fn_cases: int
    low_prev_precision: float
    low_prev_recall: float
    low_prev_fpr: float
    missed_examples: list[str]


def _transform_case_text(case: CaseRecord, fn) -> CaseRecord:
    return replace(
        case,
        narrative=fn(case.narrative),
        source_documents=tuple(replace(d, text=fn(d.text)) for d in case.source_documents),
        follow_ups=tuple(replace(f, text=fn(f.text)) for f in case.follow_ups),
    )


def _ocr_noise(text: str) -> str:
    """Simulate common OCR errors on dosages/terms (0->O, 5->S, g->q)."""
    out = re.sub(r"\b50\s*mg\b", "5O mg", text, flags=re.IGNORECASE)
    out = re.sub(r"\b5\s*mg\b", "5 mq", out, flags=re.IGNORECASE)
    out = re.sub(r"\b1,000\s*mg\b", "1,OOO mg", out, flags=re.IGNORECASE)
    out = re.sub(r"hospitalised", "hospita1ised", out, flags=re.IGNORECASE)
    return out


def _uk_us_spelling(text: str) -> str:
    swaps = [
        ("hospitalised", "hospitalized"),
        ("hospitalisation", "hospitalization"),
        ("diarrhoea", "diarrhea"),
        ("haematuria", "hematuria"),
        ("hyponatraemia", "hyponatremia"),
        ("melaena", "melena"),
    ]
    out = text
    for uk, us in swaps:
        out = re.sub(uk, us, out, flags=re.IGNORECASE)
    return out


def _casing_whitespace_noise(text: str) -> str:
    out = re.sub(r"\s+", "  ", text)
    return out.upper()


def _frequency_paraphrase(text: str) -> str:
    out = re.sub(r"\btwice daily\b", "q12h", text, flags=re.IGNORECASE)
    out = re.sub(r"\bonce daily\b", "every 24 hours", out, flags=re.IGNORECASE)
    out = re.sub(r"\bthree times daily\b", "TID", text, flags=re.IGNORECASE)
    return out


def _score_channel(
    name: str,
    cases: list[CaseRecord],
    expected_map: dict[str, set[str]],
    config: AppConfig,
    labels,
    notes: str,
) -> tuple[StressChannelResult, list[str]]:
    res = run_batch(cases, config, labels)
    pred_map: dict[str, set[str]] = {c.case_id: set() for c in cases}
    for f in res.findings:
        pred_map.setdefault(f.case_id, set()).add(f.check_id)

    tp = fp = fn = 0
    missed: list[str] = []
    for c in cases:
        exp = expected_map.get(c.case_id, set())
        pred = pred_map.get(c.case_id, set())
        tp += len(exp & pred)
        fp += len(pred - exp)
        fn_set = exp - pred
        fn += len(fn_set)
        if fn_set:
            missed.append(f"[{name}] {c.case_id}: missed {sorted(fn_set)}")

    prec = tp / (tp + fp) if (tp + fp) > 0 else 1.0
    rec = tp / (tp + fn) if (tp + fn) > 0 else 1.0
    f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
    return (
        StressChannelResult(
            channel=name,
            cases_tested=len(cases),
            TP=tp,
            FP=fp,
            FN=fn,
            precision=round(prec, 4),
            recall=round(rec, 4),
            f1=round(f1, 4),
            notes=notes,
        ),
        missed,
    )


def run_stress_tests(config: AppConfig) -> StressTestReport:
    """Execute adversarial perturbation channels and a 10%-prevalence batch simulation."""
    manifest_raw = json.loads(config.paths.manifest_file.read_text(encoding="utf-8"))["cases"]
    expected_map = {m["case_id"]: set(m["expected_checks"]) for m in manifest_raw}
    cases = load_cases_from_dir(config.paths.cases_dir)
    labels = load_labels(config.paths.labels_file)

    channels: list[tuple[str, list[CaseRecord], str]] = [
        ("baseline", cases, "Unmodified 25-case benchmark"),
        ("uk_us_spelling", [_transform_case_text(c, _uk_us_spelling) for c in cases], "UK -> US clinical spelling swaps"),
        ("frequency_paraphrase", [_transform_case_text(c, _frequency_paraphrase) for c in cases], "twice daily->q12h, once daily->every 24h, TID"),
        ("casing_whitespace", [_transform_case_text(c, _casing_whitespace_noise) for c in cases], "ALL CAPS + double spaces"),
        ("ocr_corruption", [_transform_case_text(c, _ocr_noise) for c in cases], "0->O, g->q, l->1 OCR character noise (expected drops)"),
    ]

    channel_rows = []
    all_missed: list[str] = []
    for name, perturbed, note in channels:
        sc, missed = _score_channel(name, perturbed, expected_map, config, labels, note)
        channel_rows.append(sc.__dict__)
        all_missed.extend(missed[:4])

    # Low-prevalence simulation (e.g., 100 cases, 10% containing real planted defects)
    rng = random.Random(config.stress_test.seed)
    total_n = config.stress_test.low_prevalence_total
    err_n = max(1, round(total_n * config.stress_test.low_prevalence_error_rate))
    clean_pool = [c for c in cases if not expected_map.get(c.case_id)]
    # Exclude batch-pair cases (C10/C14) so cloned case IDs don't artificially self-collide
    pos_pool = [
        c for c in cases
        if expected_map.get(c.case_id)
        and not (expected_map[c.case_id] & {"C10", "C14"})
    ]

    sim_cases: list[CaseRecord] = []
    sim_is_pos: dict[str, bool] = {}

    # Sample clean cases using unique IDs + non-colliding products/onset dates per clone
    for idx in range(total_n - err_n):
        base = clean_pool[idx % len(clean_pool)]
        cid = f"SIM-CLN-{idx:03d}"
        sim_cases.append(
            replace(
                base,
                case_id=cid,
                suspect_product=replace(base.suspect_product, name=f"Product CLN{idx:03d}"),
                narrative=base.narrative.replace(base.suspect_product.name.strip(), f"Product CLN{idx:03d}"),
                source_documents=tuple(
                    replace(d, text=d.text.replace(base.suspect_product.name.strip(), f"Product CLN{idx:03d}"))
                    for d in base.source_documents
                ),
            )
        )
        sim_is_pos[cid] = False

    for idx in range(err_n):
        base = rng.choice(pos_pool)
        cid = f"SIM-ERR-{idx:03d}"
        # Keep original product name for C11 label-bound cases (ICSR-101/109) but randomize age to avoid C14
        sim_age = 20 + ((idx * 7) % 60)
        sim_cases.append(
            replace(
                base,
                case_id=cid,
                patient=replace(base.patient, age=sim_age if not (expected_map[base.case_id] & {"C13"}) else base.patient.age),
            )
        )
        sim_is_pos[cid] = True

    sim_res = run_batch(sim_cases, config, labels)
    # Ignore C14 duplicate echoes across intentional clones when measuring single-case defect alert burden
    flagged_ids = {f.case_id for f in sim_res.findings if f.check_id != "C14"}

    tp_c = sum(1 for cid, pos in sim_is_pos.items() if pos and cid in flagged_ids)
    fp_c = sum(1 for cid, pos in sim_is_pos.items() if not pos and cid in flagged_ids)
    fn_c = sum(1 for cid, pos in sim_is_pos.items() if pos and cid not in flagged_ids)
    neg_n = total_n - err_n

    return StressTestReport(
        channels_df=pd.DataFrame(channel_rows),
        low_prev_total=total_n,
        low_prev_positive_cases=err_n,
        low_prev_flagged_cases=len(flagged_ids),
        low_prev_tp_cases=tp_c,
        low_prev_fp_cases=fp_c,
        low_prev_fn_cases=fn_c,
        low_prev_precision=round(tp_c / (tp_c + fp_c), 4) if (tp_c + fp_c) > 0 else 1.0,
        low_prev_recall=round(tp_c / (tp_c + fn_c), 4) if (tp_c + fn_c) > 0 else 1.0,
        low_prev_fpr=round(fp_c / neg_n, 4) if neg_n > 0 else 0.0,
        missed_examples=all_missed,
    )


def render_stress_markdown(report: StressTestReport) -> str:
    lines = [
        "## Adversarial Stress Test & Low-Prevalence Simulation",
        "",
        "Generated via `python main.py stress --write-doc`. These perturbations deliberately inject noise that rules were **not** hand-tuned against, exposing real operational blind spots (especially OCR errors).",
        "",
        "### Noise-Channel Robustness",
        "",
        "| Channel | Cases | TP | FP | FN | Precision | Recall | F1 | Notes |",
        "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |",
    ]
    for _, row in report.channels_df.iterrows():
        lines.append(
            f"| `{row['channel']}` | {int(row['cases_tested'])} | {int(row['TP'])} | {int(row['FP'])} | "
            f"{int(row['FN'])} | {row['precision']:.3f} | {row['recall']:.3f} | {row['f1']:.3f} | {row['notes']} |"
        )

    lines.extend(
        [
            "",
            f"### Low-Prevalence Simulation (`{report.low_prev_total}` cases, `{report.low_prev_positive_cases}` defective / {report.low_prev_positive_cases / report.low_prev_total * 100:.0f}% base rate)",
            "",
            "| Metric | Value |",
            "| :--- | :--- |",
            f"| Cases flagged (`C1–C13, C15`) | {report.low_prev_flagged_cases} |",
            f"| Case-level TP / FP / FN | {report.low_prev_tp_cases} / {report.low_prev_fp_cases} / {report.low_prev_fn_cases} |",
            f"| Case-level Precision / Recall | {report.low_prev_precision:.3f} / {report.low_prev_recall:.3f} |",
            f"| Clean-case FPR | {report.low_prev_fpr * 100:.1f}% |",
            "",
        ]
    )
    if report.missed_examples:
        lines.append("### Sample Exposed Failure Modes")
        lines.append("")
        for ex in report.missed_examples[:10]:
            lines.append(f"- {ex}")
        lines.append("")
    return "\n".join(lines)
