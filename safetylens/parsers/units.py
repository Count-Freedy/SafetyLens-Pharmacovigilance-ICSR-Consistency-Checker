"""Decimal-safe number, strength, dose, and unit parser."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from safetylens.config import ParsingConfig

# Handles commas in thousands (e.g. 1,000 mg), decimals (0.5 mg), ranges (10-20 mg / 10 to 20 mg),
# and Unicode micro symbols (µ \u00b5 and μ \u03bc).
_UNIT_TOKEN_PATTERN = r"(?:mcg\.?|mg\.?|g\.?|µg|μg|ug|micrograms?|milligrams?|grams?)"
_NUM_PATTERN = r"\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?"

_QUANTITY_RE = re.compile(
    rf"(?P<low>{_NUM_PATTERN})(?:\s*(?:[-–—]|to)\s*(?P<high>{_NUM_PATTERN}))?\s*(?P<unit>{_UNIT_TOKEN_PATTERN})(?![a-zA-Z])",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ParsedQuantity:
    value_mg: Decimal
    raw_value: Decimal
    raw_unit: str
    canonical_unit: str
    raw_text: str
    span: tuple[int, int]
    high_value_mg: Decimal | None = None
    is_range: bool = False
    is_formulation_strength: bool = False
    is_daily_total_context: bool = False

    def format_mg(self) -> str:
        """Human-friendly milligram string without trailing decimal noise."""
        norm = self.value_mg.normalize()
        txt = format(norm, "f")
        if self.is_range and self.high_value_mg is not None:
            hi = format(self.high_value_mg.normalize(), "f")
            return f"{txt}–{hi} mg"
        return f"{txt} mg"


def _to_decimal(num_str: str) -> Decimal:
    cleaned = num_str.replace(",", "").strip()
    try:
        return Decimal(cleaned)
    except InvalidOperation as exc:
        raise ValueError(f"Invalid numeric token: {num_str!r}") from exc


def normalize_unit(unit: str, config: ParsingConfig) -> str:
    """Normalize clinical unit aliases (e.g. 'µg', 'μg', 'ug', 'MG.') -> 'mcg' / 'mg' / 'g'."""
    key = unit.strip().lower()
    if key in config.unit_aliases:
        return config.unit_aliases[key]
    stripped = key.rstrip(".")
    return config.unit_aliases.get(stripped, stripped)


def to_mg(value: Decimal, unit: str, config: ParsingConfig) -> Decimal:
    """Convert a Decimal quantity to milligrams."""
    canonical = normalize_unit(unit, config)
    if canonical not in config.unit_to_mg:
        raise ValueError(f"Unsupported unit for mg conversion: {unit!r} (canonical={canonical!r})")
    return value * config.unit_to_mg[canonical]


def extract_quantities(
    text: str,
    config: ParsingConfig,
    formulation_words: list[str] | None = None,
) -> list[ParsedQuantity]:
    """Extract all mass quantities (including ranges) with context flags."""
    results: list[ParsedQuantity] = []
    form_words = [w.lower() for w in (formulation_words or [])]
    text_lower = text.lower()

    for match in _QUANTITY_RE.finditer(text):
        low_dec = _to_decimal(match.group("low"))
        high_raw = match.group("high")
        raw_unit = match.group("unit")
        canonical = normalize_unit(raw_unit, config)
        if canonical not in config.unit_to_mg:
            continue

        low_mg = low_dec * config.unit_to_mg[canonical]
        high_mg: Decimal | None = None
        is_range = False
        if high_raw:
            high_mg = _to_decimal(high_raw) * config.unit_to_mg[canonical]
            is_range = True

        # Inspect small trailing/leading window for context tags
        after = text_lower[match.end() : match.end() + 25]
        before = text_lower[max(0, match.start() - 20) : match.start()]
        is_form = any(re.search(rf"^\s*(?:of\s+)?(?:[a-z]+\s+)?{re.escape(w)}\b", after) for w in form_words)
        is_daily = bool(
            re.search(r"\b(?:total|per\s+day|/\s*day|daily\s+dose)\b", before)
            or re.search(r"^\s*(?:per\s+day|/\s*day|a\s+day|daily\b)", after)
            or re.search(r"\(\s*total\s*$", before)
        )
        # Disambiguate "10 mg once daily" (per-intake) vs "total 1000 mcg daily" (daily total)
        if is_daily and not (
            re.search(r"\b(?:total|per\s+day|/\s*day|a\s+day|daily\s+dose)\b", before)
            or re.search(r"^\s*(?:per\s+day|/\s*day|a\s+day)\b", after)
        ):
            # "10 mg daily" with no "total" means single dose taken daily unless preceded by total
            is_daily = False

        results.append(
            ParsedQuantity(
                value_mg=low_mg,
                raw_value=low_dec,
                raw_unit=raw_unit,
                canonical_unit=canonical,
                raw_text=match.group(0),
                span=(match.start(), match.end()),
                high_value_mg=high_mg,
                is_range=is_range,
                is_formulation_strength=is_form,
                is_daily_total_context=is_daily,
            )
        )
    return results


def parse_single_quantity(text: str | None, config: ParsingConfig) -> ParsedQuantity | None:
    """Parse a structured strength/dose string like '10 mg' or '500 µg'."""
    if not text:
        return None
    matches = extract_quantities(text, config)
    return matches[0] if matches else None


def quantities_equal(
    a: Decimal,
    b: Decimal,
    rel_tol: float,
    abs_tol_mg: float,
) -> bool:
    """Compare two Decimal mg values with configured absolute and relative tolerance."""
    diff = abs(a - b)
    abs_tol = Decimal(str(abs_tol_mg))
    if diff <= abs_tol:
        return True
    scale = max(abs(a), abs(b))
    if scale == 0:
        return True
    return diff <= scale * Decimal(str(rel_tol))
