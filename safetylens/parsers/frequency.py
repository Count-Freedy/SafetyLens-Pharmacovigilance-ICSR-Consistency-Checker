"""Dosing frequency parser and compound daily-dose calculator."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal

from safetylens.config import AppConfig
from safetylens.parsers.regex_cache import alternation_pattern
from safetylens.parsers.units import extract_quantities

_EVERY_N_HOURS_RE = re.compile(r"\b(?:every|q)\s*(?P<hours>\d{1,2})\s*(?:h|hr|hrs|hours?)\b", re.IGNORECASE)
_PLUS_SPLIT_RE = re.compile(r"\s+(?:plus|and|\+)\s+", re.IGNORECASE)
_TABLET_COUNT_RE = re.compile(
    r"\b(?P<count>half|a|an|one|two|three|four|five|six|\d+(?:\.\d+)?)\s+(?:tablets?|tabs?|capsules?|caps?)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ParsedFrequency:
    per_day: Decimal
    raw: str
    span: tuple[int, int]
    kind: str = "lexicon"


def extract_frequencies(text: str, frequency_map: dict[str, int]) -> list[ParsedFrequency]:
    """Extract dosing frequency phrases using longest-match-first plus 'every N hours'."""
    matches: list[ParsedFrequency] = []
    occupied: list[tuple[int, int]] = []
    text_lower = text.lower()

    def _overlaps(span: tuple[int, int]) -> bool:
        s, e = span
        return any(not (e <= os or s >= oe) for os, oe in occupied)

    # Check explicit interval patterns first (e.g. "every 8 hours", "q12h")
    for m in _EVERY_N_HOURS_RE.finditer(text_lower):
        hours = int(m.group("hours"))
        if 1 <= hours <= 24:
            per_day = Decimal("24") / Decimal(hours)
            matches.append(ParsedFrequency(per_day=per_day, raw=text[m.start():m.end()], span=m.span(), kind="interval_hours"))
            occupied.append(m.span())

    # Single compiled longest-match-first regex prevents "daily" from shadowing "twice daily"
    if frequency_map:
        pattern = alternation_pattern(tuple(frequency_map.keys()))
        for m in pattern.finditer(text_lower):
            if _overlaps(m.span()):
                continue
            phrase = m.group(0).lower()
            # Ignore "daily" inside daily-total summaries such as "(total 1000 mcg daily)"
            if phrase == "daily":
                lead = text_lower[max(0, m.start() - 30) : m.start()]
                if re.search(r"\btotal\b[^)]*$", lead):
                    continue
            matches.append(
                ParsedFrequency(
                    per_day=Decimal(frequency_map[phrase]),
                    raw=text[m.start():m.end()],
                    span=m.span(),
                    kind="lexicon",
                )
            )
            occupied.append(m.span())

    matches.sort(key=lambda item: item.span[0])
    return matches


def parse_single_frequency(text: str | None, frequency_map: dict[str, int]) -> ParsedFrequency | None:
    """Parse a structured frequency_text field into doses per day."""
    if not text:
        return None
    found = extract_frequencies(text, frequency_map)
    return found[0] if found else None


def estimate_regimen_daily_dose_mg(text: str, config: AppConfig) -> Decimal | None:
    """Estimate total daily dose (mg) from prose including add-on clauses.

    Example: "Product K 1,000 mg three times daily plus 500 mg at night" -> 3500 mg.
    Also handles "Product E 5 mg tablets: take one tablet twice daily" -> 10 mg.
    """
    clauses = _PLUS_SPLIT_RE.split(text)
    if len(clauses) > 1:
        total = Decimal("0")
        matched_any = False
        for clause in clauses:
            qtys = extract_quantities(clause, config.parsing, config.lexicons.formulation_words)
            freqs = extract_frequencies(clause, config.lexicons.frequency_per_day)
            if qtys and freqs:
                total += qtys[0].value_mg * freqs[0].per_day
                matched_any = True
        if matched_any:
            return total

    qtys = extract_quantities(text, config.parsing, config.lexicons.formulation_words)
    freqs = extract_frequencies(text, config.lexicons.frequency_per_day)
    if not qtys or not freqs:
        return None

    # Handle "5 mg tablets: take two tablets twice daily"
    multiplier = Decimal("1")
    tab_match = _TABLET_COUNT_RE.search(text)
    if tab_match and qtys[0].is_formulation_strength:
        token = tab_match.group("count").lower()
        if token in config.parsing.number_words:
            multiplier = config.parsing.number_words[token]
        else:
            multiplier = Decimal(token)

    return qtys[0].value_mg * multiplier * freqs[0].per_day
