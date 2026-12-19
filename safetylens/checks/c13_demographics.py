"""C13: Patient demographic conflicts (e.g. age) across case versions and follow-ups."""

from __future__ import annotations

import re

from safetylens.checks.base import iter_case_texts
from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.context import analyze_context
from safetylens.scoring import is_digit_transposition, make_finding

_AGE_PATTERNS = [
    re.compile(r"\bage\s+(?:is\s+|of\s+)?(?P<age>\d{1,3})\b", re.IGNORECASE),
    re.compile(r"\b(?P<age>\d{1,3})[\s-]*(?:year[\s-]*old|yo|y/o|years\s+old)\b", re.IGNORECASE),
]


def check_demographics(case: CaseRecord, config: AppConfig, labels: tuple[LabelRef, ...] = ()) -> list[Finding]:
    """Compare structured patient age against affirmed age mentions in follow-ups, sources, and narrative."""
    if case.patient.age is None:
        return []

    struct_age = case.patient.age
    findings: list[Finding] = []
    seen: set[int] = set()

    for unit in iter_case_texts(case):
        for pat in _AGE_PATTERNS:
            for m in pat.finditer(unit.text):
                cand_age = int(m.group("age"))
                if cand_age == struct_age or cand_age <= 0 or cand_age > 125 or cand_age in seen:
                    continue
                ctx = analyze_context(unit.text, m.start(), m.end(), config.lexicons.context)
                if ctx.is_negated:
                    continue
                seen.add(cand_age)

                tags: list[str] = []
                uncertain = (
                    "The newer entry is not automatically authoritative — verify which age matches "
                    "the primary medical record or birth date."
                )
                if is_digit_transposition(struct_age, cand_age):
                    tags.append("possible_digit_transposition")
                    uncertain += (
                        f" Ages {struct_age} and {cand_age} are adjacent-digit transpositions "
                        "(consistent with a keystroke swap)."
                    )

                findings.append(
                    make_finding(
                        check_id="C13",
                        case_id=case.case_id,
                        config=config,
                        what_was_found=(
                            f"Structured patient age is {struct_age} {case.patient.age_unit}, "
                            f"while {unit.location} states {cand_age} years."
                        ),
                        why_flagged=(
                            "Demographic updates inside free-text correspondence are easy to overlook "
                            "when reviewers assume baseline patient fields are unchanged."
                        ),
                        where_evidence_is=(
                            f"Case field patient.age={struct_age} (v{case.version}) vs {unit.location}: \"{unit.text}\""
                        ),
                        what_remains_uncertain=uncertain,
                        what_needs_review=(
                            f"Confirm the patient's accurate age ({struct_age} vs {cand_age}) and check "
                            "whether pediatric/elderly safety interpretation is affected."
                        ),
                        evidence_spans=(
                            EvidenceSpan(location="patient.age", quote=str(struct_age), version=case.version),
                            EvidenceSpan(location=unit.location, quote=unit.text, doc_id=unit.doc_id, page=unit.page),
                        ),
                        uncertainty_tags=tuple(tags),
                    )
                )
    return findings
