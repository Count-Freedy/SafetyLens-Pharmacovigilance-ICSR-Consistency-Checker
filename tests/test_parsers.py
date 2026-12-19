"""Unit tests for deterministic parsing utilities and uncertainty heuristics."""

from datetime import date
from decimal import Decimal

from safetylens.config import load_config
from safetylens.parsers.context import analyze_context, split_sentences
from safetylens.parsers.dates import extract_dates, parse_structured_date
from safetylens.parsers.frequency import (
    estimate_regimen_daily_dose_mg,
    extract_frequencies,
    parse_single_frequency,
)
from safetylens.parsers.units import (
    extract_quantities,
    normalize_unit,
    parse_single_quantity,
    quantities_equal,
)
from safetylens.scoring import detect_ocr_magnitude_ratio, is_digit_transposition


CFG = load_config("config.toml")


def test_unit_normalization_and_unicode_micro():
    assert normalize_unit("µg", CFG.parsing) == "mcg"   # \u00b5
    assert normalize_unit("μg", CFG.parsing) == "mcg"   # \u03bc
    assert normalize_unit("ug", CFG.parsing) == "mcg"
    assert normalize_unit("MG.", CFG.parsing) == "mg"

    q_mcg = parse_single_quantity("500 µg", CFG.parsing)
    q_mg = parse_single_quantity("0.5 mg", CFG.parsing)
    assert q_mcg is not None and q_mg is not None
    assert quantities_equal(q_mcg.value_mg, q_mg.value_mg, 0.01, 0.01)


def test_extract_quantities_ranges_and_formulation():
    items = extract_quantities("Take 10–20 mg tablets, total 40 mg per day", CFG.parsing, CFG.lexicons.formulation_words)
    assert len(items) == 2
    assert items[0].is_range is True
    assert items[0].value_mg == Decimal("10")
    assert items[0].high_value_mg == Decimal("20")
    assert items[0].is_formulation_strength is True
    assert items[1].is_daily_total_context is True


def test_date_formats_partial_and_ambiguity():
    d_iso = parse_structured_date("2026-05-12", CFG.parsing)
    d_dmy = parse_structured_date("12/05/2026", CFG.parsing)
    d_partial = extract_dates("Onset on 12 May.", CFG.parsing, reference_year=2026)[0]

    assert d_iso is not None and d_iso.value == date(2026, 5, 12) and not d_iso.ambiguous_dmy_mdy
    assert d_dmy is not None and d_dmy.value == date(2026, 5, 12) and d_dmy.ambiguous_dmy_mdy
    assert d_partial.value == date(2026, 5, 12) and d_partial.precision == "partial"


def test_date_non_ambiguous_when_day_gt_12():
    d = parse_structured_date("21/05/2026", CFG.parsing)
    assert d is not None and d.value == date(2026, 5, 21) and not d.ambiguous_dmy_mdy


def test_frequency_longest_match_and_intervals():
    assert parse_single_frequency("twice daily", CFG.lexicons.frequency_per_day).per_day == Decimal("2")
    assert parse_single_frequency("BID", CFG.lexicons.frequency_per_day).per_day == Decimal("2")
    assert parse_single_frequency("every 8 hours", CFG.lexicons.frequency_per_day).per_day == Decimal("3")

    hits = extract_frequencies("take one tablet twice daily", CFG.lexicons.frequency_per_day)
    assert len(hits) == 1 and hits[0].per_day == Decimal("2")


def test_compound_regimen_and_tablet_multiplier():
    assert estimate_regimen_daily_dose_mg(
        "Product K 1,000 mg three times daily plus 500 mg at night", CFG
    ) == Decimal("3500")
    assert estimate_regimen_daily_dose_mg(
        "Product E 5 mg tablets: take two tablets twice daily", CFG
    ) == Decimal("20")


def test_context_negation_pseudo_and_historical():
    s1 = "No hospitalisation was required."
    idx = s1.lower().index("hospitalisation")
    st1 = analyze_context(s1, idx, idx + len("hospitalisation"), CFG.lexicons.context, 2024)
    assert st1.is_negated is True

    s2 = "History of hospitalisation in 2019 for appendicitis."
    idx2 = s2.lower().index("hospitalisation")
    st2 = analyze_context(s2, idx2, idx2 + len("hospitalisation"), CFG.lexicons.context, 2024)
    assert st2.is_historical is True and st2.historical_year == 2019

    # Pseudo-negation ("not fully") must NOT negate "not fully resolved"
    s3 = "Swelling reduced but not fully resolved."
    idx3 = s3.lower().index("not fully resolved")
    st3 = analyze_context(s3, idx3, idx3 + len("not fully resolved"), CFG.lexicons.context, 2024)
    assert st3.is_negated is False

    # Clause terminator stops negation scope bleeding forward
    s4 = "No fever; hospitalised for 2 days."
    idx4 = s4.lower().index("hospitalised")
    st4 = analyze_context(s4, idx4, idx4 + len("hospitalised"), CFG.lexicons.context, 2024)
    assert st4.is_negated is False

    assert len(split_sentences(s4)) == 2
    # Decimal dosages and dotted Rx abbreviations must not split sentences
    s5 = "Received Product X 0.25 mg b.i.d. starting 01/10/2026. Rash appeared 03/10/2026."
    assert len(split_sentences(s5)) == 2


def test_uncertainty_heuristics():
    assert is_digit_transposition(54, 45) is True
    assert is_digit_transposition(12, 21) is True
    assert is_digit_transposition(50, 5) is False

    is_ocr, factor = detect_ocr_magnitude_ratio(Decimal("50"), Decimal("5"), CFG)
    assert is_ocr is True and factor == "10x"
    assert detect_ocr_magnitude_ratio(Decimal("50"), Decimal("25"), CFG) == (False, None)
