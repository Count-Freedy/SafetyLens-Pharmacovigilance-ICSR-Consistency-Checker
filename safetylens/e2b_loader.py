"""Read-only ICH E2B(R3)-style XML adapter mapping standard element codes into CaseRecord.

Hardened against XXE, DTD declarations, and entity-expansion (Billion Laughs) attacks via
an explicit raw pre-check plus defusedxml.ElementTree.
"""

from __future__ import annotations

import re
from decimal import Decimal
from pathlib import Path
from typing import Any

from defusedxml import ElementTree as DET
from defusedxml.common import DefusedXmlException

from safetylens.models import (
    CaseRecord,
    EventInfo,
    FollowUpInfo,
    PatientInfo,
    ProductInfo,
    SourceDoc,
)

_FORBIDDEN_XML_DECL_RE = re.compile(r"<!\s*(?:DOCTYPE|ENTITY)\b", re.IGNORECASE)

_OUTCOME_CODE_MAP = {
    "1": "recovered",
    "2": "recovering",
    "3": "not recovered",
    "4": "recovered with sequelae",
    "5": "fatal",
    "0": "unknown",
}

_SEX_CODE_MAP = {
    "1": "male",
    "2": "female",
    "0": "unknown",
}


def _strip_ns(tag: str) -> str:
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _find_text(elem: Any, tag: str, default: str = "") -> str:
    for child in elem.iter():
        if _strip_ns(child.tag) == tag and child.text is not None:
            return child.text.strip()
    return default


def _parse_int_field(raw: str, field_name: str, default: int | None = None, *, allow_float: bool = False) -> int | None:
    cleaned = raw.strip()
    if not cleaned:
        return default
    try:
        value = int(float(cleaned)) if allow_float else int(cleaned)
    except ValueError as exc:
        raise ValueError(f"Invalid numeric value for E2B field '{field_name}': {cleaned!r}") from exc
    return value


def _normalize_e2b_date(raw: str) -> str | None:
    """Convert E2B CCYYMMDD[HHMMSS] timestamps into ISO YYYY-MM-DD."""
    digits = "".join(ch for ch in raw if ch.isdigit())
    if len(digits) >= 8:
        return f"{digits[:4]}-{digits[4:6]}-{digits[6:8]}"
    return raw.strip() or None


def ucum_interval_to_frequency(interval_num: str, interval_unit: str) -> str | None:
    """Convert ICH E2B(R3) G.k.4.r.2 + G.k.4.r.3 UCUM dosing interval into prose frequency."""
    if not interval_num or not interval_unit:
        return None
    try:
        num = Decimal(interval_num.strip())
    except Exception:
        return None
    if num <= 0:
        return None
    unit = interval_unit.strip().lower()
    if unit == "d":
        per_day = Decimal("1") / num
    elif unit == "h":
        per_day = Decimal("24") / num
    elif unit == "wk":
        return f"every {interval_num} week(s)"
    else:
        return None

    rounded = per_day.normalize()
    mapping = {
        Decimal("1"): "once daily",
        Decimal("2"): "twice daily",
        Decimal("3"): "three times daily",
        Decimal("4"): "four times daily",
    }
    return mapping.get(rounded, f"{format(rounded, 'f')} times daily")


def _safe_parse_xml_bytes(raw_bytes: bytes, source_label: str) -> Any:
    """Validate and safely parse XML bytes, rejecting DTD/ENTITY declarations and XXE."""
    try:
        text_preview = raw_bytes.decode("utf-8", errors="strict")
    except UnicodeDecodeError:
        text_preview = raw_bytes.decode("latin-1", errors="ignore")

    if _FORBIDDEN_XML_DECL_RE.search(text_preview):
        raise ValueError(
            f"Unsafe XML declaration (DOCTYPE/ENTITY) rejected in {source_label}."
        )

    try:
        return DET.fromstring(raw_bytes, forbid_dtd=True, forbid_entities=True, forbid_external=True)
    except DefusedXmlException as exc:
        raise ValueError(f"Unsafe XML construct rejected in {source_label}: {type(exc).__name__}") from exc
    except Exception as exc:
        raise ValueError(f"Malformed XML in {source_label}: {exc}") from exc


def load_e2b_xml(path: str | Path) -> CaseRecord:
    """Parse an ICH E2B(R3)-tagged XML file safely into a SafetyLens CaseRecord."""
    file_path = Path(path)
    raw_bytes = file_path.read_bytes()
    root = _safe_parse_xml_bytes(raw_bytes, file_path.name)

    case_id = _find_text(root, "C.1.1", file_path.stem)
    version = _parse_int_field(_find_text(root, "C.1.version", "1"), "C.1.version", default=1)
    if version is None or version < 1:
        raise ValueError(f"Invalid E2B version 'C.1.version': {version!r}")
    jurisdiction = _find_text(root, "C.1.jurisdiction", "EU")
    assessment_date = _normalize_e2b_date(_find_text(root, "C.1.5") or _find_text(root, "C.1.4")) or ""

    age = _parse_int_field(_find_text(root, "D.2.2a"), "D.2.2a", default=None, allow_float=True)
    if age is not None and (age < 0 or age > 130):
        raise ValueError(f"Out-of-range patient age in E2B field 'D.2.2a': {age}")
    sex_raw = _find_text(root, "D.5", "0")
    sex = _SEX_CODE_MAP.get(sex_raw, sex_raw.lower() or "unknown")
    med_hist = tuple(
        el.text.strip()
        for el in root.iter()
        if _strip_ns(el.tag) == "D.7.1.r.1b" and el.text and el.text.strip()
    )
    patient = PatientInfo(age=age, sex=sex, medical_history=med_hist)

    suspect_el: Any | None = None
    conmeds: list[str] = []
    for el in root.iter():
        if _strip_ns(el.tag) != "drug":
            continue
        char_code = _find_text(el, "G.k.1", "1")
        if char_code == "1" and suspect_el is None:
            suspect_el = el
        elif char_code == "2":
            cname = _find_text(el, "G.k.2.2")
            if cname:
                conmeds.append(cname)

    if suspect_el is None:
        raise ValueError(f"No suspect <drug> (G.k.1=1) element found in {file_path.name}")

    dose_num = _find_text(suspect_el, "G.k.4.r.1a")
    dose_unit = _find_text(suspect_el, "G.k.4.r.1b")
    dose_str = f"{dose_num} {dose_unit}".strip() if dose_num and dose_unit else None
    freq_text = (
        ucum_interval_to_frequency(
            _find_text(suspect_el, "G.k.4.r.2"),
            _find_text(suspect_el, "G.k.4.r.3"),
        )
        or _find_text(suspect_el, "G.k.4.r.8")
        or None
    )

    suspect = ProductInfo(
        name=_find_text(suspect_el, "G.k.2.2", "Unknown Product"),
        strength=_find_text(suspect_el, "G.k.strength") or dose_str,
        dose_per_intake=dose_str,
        frequency_text=freq_text,
        daily_dose=_find_text(suspect_el, "G.k.daily_dose") or dose_str,
        indication=_find_text(suspect_el, "G.k.7.r.1") or None,
        start_date=_normalize_e2b_date(_find_text(suspect_el, "G.k.4.r.4")),
        end_date=_normalize_e2b_date(_find_text(suspect_el, "G.k.4.r.5")),
        previous_names=tuple(
            el.text.strip()
            for el in suspect_el.iter()
            if _strip_ns(el.tag) == "G.k.previous_name" and el.text and el.text.strip()
        ),
    )

    events: list[EventInfo] = []
    for el in root.iter():
        if _strip_ns(el.tag) != "reaction":
            continue
        hosp_raw = _find_text(el, "E.i.3.2c", "false").lower()
        outcome_raw = _find_text(el, "E.i.7", "0")
        events.append(
            EventInfo(
                coded_term=_find_text(el, "E.i.1.2", _find_text(el, "E.i.2.1b", "Unknown Event")),
                onset_date=_normalize_e2b_date(_find_text(el, "E.i.4")),
                end_date=_normalize_e2b_date(_find_text(el, "E.i.5")),
                seriousness_hospitalisation=hosp_raw in {"true", "1", "yes"},
                outcome=_OUTCOME_CODE_MAP.get(outcome_raw, outcome_raw.lower()),
                dechallenge=_find_text(el, "G.k.9.i.4", "unknown").lower(),
                causality=_find_text(el, "G.k.9.i.2.r.3", "unknown").lower(),
                causality_rationale=_find_text(el, "causality_rationale"),
                listedness=_find_text(el, "listedness", "unknown").lower(),
                label_version=_find_text(el, "label_version") or None,
                listedness_basis=_find_text(el, "listedness_basis"),
            )
        )

    sources = tuple(
        SourceDoc(
            doc_id=_find_text(el, "doc_id", f"XML-DOC-{idx}"),
            doc_type=_find_text(el, "doc_type", "source"),
            date=_normalize_e2b_date(_find_text(el, "doc_date")) or "",
            page=_parse_int_field(_find_text(el, "page", "1"), "page", default=1) or 1,
            text=_find_text(el, "text"),
        )
        for idx, el in enumerate(
            (e for e in root.iter() if _strip_ns(e.tag) == "source_document"), start=1
        )
    )

    follow_ups = tuple(
        FollowUpInfo(
            followup_id=_find_text(el, "followup_id", f"XML-FU-{idx}"),
            date=_normalize_e2b_date(_find_text(el, "fu_date")) or "",
            text=_find_text(el, "text"),
            applied_in_version=version,
        )
        for idx, el in enumerate(
            (e for e in root.iter() if _strip_ns(e.tag) == "follow_up"), start=1
        )
    )

    return CaseRecord(
        case_id=case_id,
        version=version,
        jurisdiction=jurisdiction,
        assessment_date=assessment_date,
        patient=patient,
        suspect_product=suspect,
        concomitant_products=tuple(conmeds),
        events=tuple(events),
        narrative=_find_text(root, "H.1"),
        source_documents=sources,
        follow_ups=follow_ups,
        source_file=file_path.name,
    )


def load_case_any(path: str | Path) -> CaseRecord:
    """Load either JSON or ICH E2B(R3)-style XML based on file extension."""
    from safetylens.models import load_case

    p = Path(path)
    if p.suffix.lower() == ".xml":
        return load_e2b_xml(p)
    return load_case(p)
