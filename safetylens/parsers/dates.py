"""Strict, partial, and ambiguity-aware date parser with semantic role hints."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date

from safetylens.config import ParsingConfig

_MONTHS = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}
_MONTH_PATTERN = r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"

_ISO_RE = re.compile(r"\b(?P<y>\d{4})-(?P<m>\d{2})-(?P<d>\d{2})\b")
_SLASH_RE = re.compile(r"\b(?P<a>\d{1,2})[/-](?P<b>\d{1,2})[/-](?P<y>\d{4})\b")
_DMY_TEXT_RE = re.compile(rf"\b(?P<d>\d{{1,2}})\s+(?P<mon>{_MONTH_PATTERN})(?:\s+(?P<y>\d{{4}}))?\b", re.IGNORECASE)
_MDY_TEXT_RE = re.compile(rf"\b(?P<mon>{_MONTH_PATTERN})\s+(?P<d>\d{{1,2}})(?:,?\s+(?P<y>\d{{4}}))?\b", re.IGNORECASE)


@dataclass(frozen=True)
class ParsedDate:
    value: date
    raw: str
    span: tuple[int, int]
    precision: str = "full"         # "full" | "partial"
    ambiguous_dmy_mdy: bool = False
    format_kind: str = "iso"


def parse_structured_date(raw: str | None, config: ParsingConfig) -> ParsedDate | None:
    """Parse a structured date field (ISO preferred, then configured DMY/MDY)."""
    if not raw:
        return None
    matches = extract_dates(raw.strip(), config)
    return matches[0] if matches else None


def _safe_date(y: int, m: int, d: int) -> date | None:
    try:
        return date(y, m, d)
    except ValueError:
        return None


def _overlaps(span: tuple[int, int], existing: list[ParsedDate]) -> bool:
    s, e = span
    return any(not (e <= item.span[0] or s >= item.span[1]) for item in existing)


def extract_dates(
    text: str,
    config: ParsingConfig,
    reference_year: int | None = None,
) -> list[ParsedDate]:
    """Extract ISO, numeric DMY/MDY, and month-name (full or partial) dates in text order."""
    ref_year = reference_year or config.default_year
    found: list[ParsedDate] = []

    for m in _ISO_RE.finditer(text):
        dt = _safe_date(int(m.group("y")), int(m.group("m")), int(m.group("d")))
        if dt:
            found.append(ParsedDate(dt, m.group(0), m.span(), "full", False, "iso"))

    for m in _SLASH_RE.finditer(text):
        if _overlaps(m.span(), found):
            continue
        a, b, y = int(m.group("a")), int(m.group("b")), int(m.group("y"))
        ambiguous = a <= 12 and b <= 12 and a != b
        if config.date_order == "DMY":
            dt = _safe_date(y, b, a)
            if dt is None and a <= 12:
                dt = _safe_date(y, a, b)
        else:
            dt = _safe_date(y, a, b)
            if dt is None and b <= 12:
                dt = _safe_date(y, b, a)
        if dt:
            found.append(ParsedDate(dt, m.group(0), m.span(), "full", ambiguous, "numeric"))

    for m in _DMY_TEXT_RE.finditer(text):
        if _overlaps(m.span(), found):
            continue
        day = int(m.group("d"))
        mon = _MONTHS[m.group("mon").lower()]
        year_str = m.group("y")
        year = int(year_str) if year_str else ref_year
        dt = _safe_date(year, mon, day)
        if dt:
            found.append(
                ParsedDate(
                    value=dt,
                    raw=m.group(0),
                    span=m.span(),
                    precision="full" if year_str else "partial",
                    ambiguous_dmy_mdy=False,
                    format_kind="text_dmy",
                )
            )

    for m in _MDY_TEXT_RE.finditer(text):
        if _overlaps(m.span(), found):
            continue
        day = int(m.group("d"))
        mon = _MONTHS[m.group("mon").lower()]
        year_str = m.group("y")
        year = int(year_str) if year_str else ref_year
        dt = _safe_date(year, mon, day)
        if dt:
            found.append(
                ParsedDate(
                    value=dt,
                    raw=m.group(0),
                    span=m.span(),
                    precision="full" if year_str else "partial",
                    ambiguous_dmy_mdy=False,
                    format_kind="text_mdy",
                )
            )

    found.sort(key=lambda item: item.span[0])
    return found


def infer_date_roles(
    sentence: str,
    parsed: ParsedDate,
    role_keywords: dict[str, list[str]],
) -> set[str]:
    """Assign semantic role labels (onset, drug_start, confirmation, stop, discharge) near a date."""
    s_low = sentence.lower()
    roles: set[str] = set()
    for role, keywords in role_keywords.items():
        if any(kw in s_low for kw in keywords):
            roles.add(role)
    return roles
