"""Check registry for SafetyLens single-case and batch rules."""

from __future__ import annotations

from safetylens.checks.base import BatchCheckFn, SingleCaseCheckFn
from safetylens.checks.c01_strength import check_strength
from safetylens.checks.c02_dates import check_dates
from safetylens.checks.c03_frequency import check_frequency
from safetylens.checks.c04_daily_dose import check_daily_dose
from safetylens.checks.c05_hospitalisation import check_hospitalisation
from safetylens.checks.c06_outcome import check_outcome
from safetylens.checks.c07_stale_product import check_stale_product
from safetylens.checks.c08_uncoded_events import check_uncoded_events
from safetylens.checks.c09_causality_dechallenge import check_causality_and_dechallenge_batch
from safetylens.checks.c10_listedness_label import check_listedness_label_batch
from safetylens.checks.c11_label_regimen import check_label_regimen
from safetylens.checks.c12_followup_diff import check_followup_diff
from safetylens.checks.c13_demographics import check_demographics
from safetylens.checks.c14_duplicates import check_duplicates_batch
from safetylens.checks.c15_traceability import check_traceability

SINGLE_CASE_CHECKS: dict[str, SingleCaseCheckFn] = {
    "C1": check_strength,
    "C2": check_dates,
    "C3": check_frequency,
    "C4": check_daily_dose,
    "C5": check_hospitalisation,
    "C6": check_outcome,
    "C7": check_stale_product,
    "C8": check_uncoded_events,
    "C11": check_label_regimen,
    "C12": check_followup_diff,
    "C13": check_demographics,
    "C15": check_traceability,
}

BATCH_CHECKS: dict[str, BatchCheckFn] = {
    "C9": check_causality_and_dechallenge_batch,
    "C10": check_listedness_label_batch,
    "C14": check_duplicates_batch,
}
