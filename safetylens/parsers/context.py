"""Lightweight ConText-style sentence splitting, negation, and temporality analysis.

Inspired by Harkema et al. (2009), adapted to deterministic pharmacovigilance rules.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from safetylens.config import ContextLexicon

# Split on sentence punctuation only when NOT inside a decimal (0.25) or dotted Rx abbrev (b.i.d.).
# Note: "2026. Rash" IS split because the char after '.' is whitespace, not a digit.
_SENTENCE_BOUNDARY_RE = re.compile(
    r"(?<!\b[bqto]\.i\.d)(?<!\b[qo]\.d)[.!?]+(?=\s+[A-Z]|\s*$)|;(?=\s|$)",
    re.IGNORECASE,
)
_YEAR_RE = re.compile(r"\b(19\d{2}|20\d{2})\b")


@dataclass(frozen=True)
class SentenceSpan:
    text: str
    start: int
    end: int


@dataclass(frozen=True)
class ContextStatus:
    is_negated: bool
    is_historical: bool
    matched_trigger: str | None = None
    historical_year: int | None = None


def split_sentences(text: str) -> list[SentenceSpan]:
    """Split text into sentences preserving decimal numbers, dotted abbrevs, and exact offsets."""
    spans: list[SentenceSpan] = []
    pos = 0
    for match in _SENTENCE_BOUNDARY_RE.finditer(text):
        end = match.end()
        raw = text[pos:end]
        stripped = raw.strip()
        if stripped:
            lead_ws = len(raw) - len(raw.lstrip())
            trail_ws = len(raw) - len(raw.rstrip())
            spans.append(SentenceSpan(text=stripped, start=pos + lead_ws, end=end - trail_ws))
        pos = end
    if pos < len(text):
        raw = text[pos:]
        stripped = raw.strip()
        if stripped:
            lead_ws = len(raw) - len(raw.lstrip())
            trail_ws = len(raw) - len(raw.rstrip())
            spans.append(SentenceSpan(text=stripped, start=pos + lead_ws, end=len(text) - trail_ws))
    return spans


def _left_clause(text_lower: str, match_start: int, lexicon: ContextLexicon) -> str:
    win_start = max(0, match_start - lexicon.negation_window_chars)
    prefix = text_lower[win_start:match_start]
    cut = 0
    for term in lexicon.clause_terminators:
        idx = prefix.rfind(term)
        if idx != -1:
            cut = max(cut, idx + len(term))
    return prefix[cut:]


def _right_clause(text_lower: str, match_end: int, lexicon: ContextLexicon) -> str:
    win_end = min(len(text_lower), match_end + lexicon.negation_window_chars)
    suffix = text_lower[match_end:win_end]
    cut = len(suffix)
    for term in lexicon.clause_terminators:
        idx = suffix.find(term)
        if idx != -1:
            cut = min(cut, idx)
    return suffix[:cut]


def _mask_pseudo_negations(clause: str, pseudo_triggers: list[str]) -> str:
    masked = clause
    for pseudo in pseudo_triggers:
        if pseudo in masked:
            masked = masked.replace(pseudo, " " * len(pseudo))
    return masked


def analyze_context(
    text: str,
    match_start: int,
    match_end: int,
    lexicon: ContextLexicon,
    historical_year_cutoff: int = 2024,
) -> ContextStatus:
    """Determine negation and historical status for a matched span."""
    text_lower = text.lower()
    left = _left_clause(text_lower, match_start, lexicon)
    right = _right_clause(text_lower, match_end, lexicon)

    # Check historical context (either explicit trigger or explicit pre-cutoff year nearby)
    is_historical = False
    historical_year: int | None = None
    hist_trigger: str | None = None

    clause_combined = f"{left}{text_lower[match_start:match_end]}{right}"
    for trig in lexicon.historical_triggers:
        if trig in left:
            is_historical = True
            hist_trigger = trig.strip()
            break

    for yr_match in _YEAR_RE.finditer(clause_combined):
        yr = int(yr_match.group(1))
        if yr <= historical_year_cutoff and (
            is_historical or f"in {yr}" in right or f"in {yr}" in left
        ):
            is_historical = True
            historical_year = yr
            if not hist_trigger:
                hist_trigger = f"in {yr}"
            break

    # Mask pseudo-negations ("not fully", "no improvement", etc.) before trigger matching
    left_masked = _mask_pseudo_negations(left, lexicon.pseudo_negation_triggers)
    right_masked = _mask_pseudo_negations(right, lexicon.pseudo_negation_triggers)

    neg_trigger: str | None = None
    # Left-side triggers + multi-term list coordination ("no difficulty breathing or facial swelling")
    for trig in sorted(lexicon.negation_triggers, key=len, reverse=True):
        if trig in left_masked:
            # Verify the trigger isn't neutralized by a comma-separated positive transition isn't needed for "or"
            neg_trigger = trig.strip()
            break

    # Post-span negation (e.g., "hospitalisation was ruled out", "hospitalisation not required")
    if not neg_trigger:
        for post_trig in ("was ruled out", "ruled out", "not required", "was not required", "not needed", "declined"):
            if post_trig in right_masked:
                neg_trigger = post_trig
                break

    return ContextStatus(
        is_negated=neg_trigger is not None,
        is_historical=is_historical,
        matched_trigger=neg_trigger or hist_trigger,
        historical_year=historical_year,
    )
