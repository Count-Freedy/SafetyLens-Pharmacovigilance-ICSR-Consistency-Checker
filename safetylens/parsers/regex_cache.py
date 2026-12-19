"""Compiled regex caching utilities to keep check execution fast across large batches."""

from __future__ import annotations

import re
from functools import lru_cache


@lru_cache(maxsize=2048)
def word_pattern(phrase: str) -> re.Pattern[str]:
    """Return a cached case-insensitive word-boundary regex for a phrase."""
    return re.compile(rf"(?<![a-z0-9]){re.escape(phrase)}(?![a-z0-9])", re.IGNORECASE)


@lru_cache(maxsize=64)
def alternation_pattern(phrases: tuple[str, ...]) -> re.Pattern[str]:
    """Compile a single longest-match-first word-boundary alternation regex."""
    ordered = sorted(phrases, key=len, reverse=True)
    body = "|".join(re.escape(p) for p in ordered)
    return re.compile(rf"(?<![a-z0-9])(?:{body})(?![a-z0-9])", re.IGNORECASE)
