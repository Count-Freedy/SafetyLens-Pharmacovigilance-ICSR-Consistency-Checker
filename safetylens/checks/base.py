"""Shared check protocols and text-source iteration helpers."""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, Finding, LabelRef

SingleCaseCheckFn = Callable[[CaseRecord, AppConfig, tuple[LabelRef, ...]], list[Finding]]
BatchCheckFn = Callable[[list[CaseRecord], AppConfig, tuple[LabelRef, ...]], list[Finding]]

_WS_RE = re.compile(r"\s+")


def _norm_ws(text: str) -> str:
    """Collapse repeated whitespace/newlines so PDF/email line breaks never break triggers."""
    return _WS_RE.sub(" ", text).strip()


@dataclass(frozen=True)
class TextUnit:
    """A single traceable block of text within a case."""

    location: str
    text: str
    doc_id: str | None = None
    page: int | None = None
    version: int | None = None
    doc_date: str | None = None
    is_source: bool = False
    is_followup: bool = False


def iter_case_texts(case: CaseRecord, include_narrative: bool = True, include_followups: bool = True) -> list[TextUnit]:
    """Yield traceable text blocks from source documents, follow-ups, and narrative."""
    units: list[TextUnit] = []
    for doc in case.source_documents:
        units.append(
            TextUnit(
                location=f"Source {doc.doc_id} ({doc.doc_type}, {doc.date}, p.{doc.page})",
                text=_norm_ws(doc.text),
                doc_id=doc.doc_id,
                page=doc.page,
                doc_date=doc.date,
                is_source=True,
            )
        )
    if include_followups:
        for fu in case.follow_ups:
            units.append(
                TextUnit(
                    location=f"Follow-up {fu.followup_id} ({fu.date})",
                    text=_norm_ws(fu.text),
                    doc_id=fu.followup_id,
                    doc_date=fu.date,
                    is_followup=True,
                )
            )
    if include_narrative and case.narrative:
        units.append(
            TextUnit(
                location=f"Narrative (v{case.version})",
                text=_norm_ws(case.narrative),
                version=case.version,
            )
        )
    return units
