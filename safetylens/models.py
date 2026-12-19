"""Core immutable data models for SafetyLens ICSR quality review."""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class SourceDoc:
    doc_id: str
    doc_type: str
    date: str
    page: int
    text: str


@dataclass(frozen=True)
class FollowUpInfo:
    followup_id: str
    date: str
    text: str
    applied_in_version: int | None = None


@dataclass(frozen=True)
class PatientInfo:
    age: int | None
    age_unit: str = "years"
    sex: str = "unknown"
    medical_history: tuple[str, ...] = ()
    age_is_estimate: bool = False


@dataclass(frozen=True)
class ProductInfo:
    name: str
    strength: str | None = None
    dose_per_intake: str | None = None
    frequency_text: str | None = None
    daily_dose: str | None = None
    indication: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    previous_names: tuple[str, ...] = ()
    dose_change_recorded: bool = False


@dataclass(frozen=True)
class EventInfo:
    coded_term: str
    onset_date: str | None = None
    end_date: str | None = None
    seriousness_hospitalisation: bool = False
    outcome: str = "unknown"
    dechallenge: str = "unknown"
    causality: str = "unknown"
    causality_rationale: str = ""
    listedness: str = "unknown"
    label_version: str | None = None
    listedness_basis: str = ""


@dataclass(frozen=True)
class CaseRecord:
    case_id: str
    version: int
    jurisdiction: str
    assessment_date: str
    patient: PatientInfo
    suspect_product: ProductInfo
    concomitant_products: tuple[str, ...]
    events: tuple[EventInfo, ...]
    narrative: str
    source_documents: tuple[SourceDoc, ...] = ()
    follow_ups: tuple[FollowUpInfo, ...] = ()
    source_file: str = ""


@dataclass(frozen=True)
class LabelRef:
    product: str
    version: str
    jurisdiction: str
    effective_from: str
    effective_to: str | None
    indications: tuple[str, ...]
    max_daily_dose_mg: float | None
    listed_events: tuple[str, ...]


@dataclass(frozen=True)
class EvidenceSpan:
    location: str
    quote: str
    doc_id: str | None = None
    page: int | None = None
    version: int | None = None


@dataclass(frozen=True)
class Finding:
    """Five-part explainable quality-review finding (immutable)."""

    check_id: str
    case_id: str
    severity: str
    risk_score: int
    what_was_found: str
    why_flagged: str
    where_evidence_is: str
    what_remains_uncertain: str
    what_needs_review: str
    evidence_spans: tuple[EvidenceSpan, ...] = ()
    uncertainty_tags: tuple[str, ...] = ()
    related_case_ids: tuple[str, ...] = ()
    finding_hash: str = ""

    def __post_init__(self) -> None:
        if not self.finding_hash:
            payload = f"{self.case_id}|{self.check_id}|{self.what_was_found}|{self.where_evidence_is}"
            digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()[:12]
            object.__setattr__(self, "finding_hash", digest)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def format_five_part(self) -> str:
        header = f"[{self.severity} | Score {self.risk_score}/100] {self.check_id} — Case {self.case_id} (#{self.finding_hash})"
        tags = f"  Tags: {', '.join(self.uncertainty_tags)}\n" if self.uncertainty_tags else ""
        return (
            f"{header}\n"
            f"  1. What was found:         {self.what_was_found}\n"
            f"  2. Why it was flagged:     {self.why_flagged}\n"
            f"  3. Where the evidence is:  {self.where_evidence_is}\n"
            f"  4. What remains uncertain: {self.what_remains_uncertain}\n"
            f"  5. What needs review:      {self.what_needs_review}\n"
            f"{tags}"
        )


@dataclass(frozen=True)
class FeedbackRecord:
    timestamp: str
    case_id: str
    check_id: str
    finding_hash: str
    decision: str  # "confirmed" | "dismissed" | "needs_followup"
    reviewer_note: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def load_case(path: str | Path) -> CaseRecord:
    """Deserialize a CaseRecord from a JSON file."""
    file_path = Path(path)
    with file_path.open("r", encoding="utf-8") as fh:
        raw = json.load(fh)

    pat = raw["patient"]
    patient = PatientInfo(
        age=pat.get("age"),
        age_unit=pat.get("age_unit", "years"),
        sex=pat.get("sex", "unknown"),
        medical_history=tuple(pat.get("medical_history", [])),
        age_is_estimate=bool(pat.get("age_is_estimate", False)),
    )

    sp = raw["suspect_product"]
    suspect = ProductInfo(
        name=sp["name"],
        strength=sp.get("strength"),
        dose_per_intake=sp.get("dose_per_intake"),
        frequency_text=sp.get("frequency_text"),
        daily_dose=sp.get("daily_dose"),
        indication=sp.get("indication"),
        start_date=sp.get("start_date"),
        end_date=sp.get("end_date"),
        previous_names=tuple(sp.get("previous_names", [])),
        dose_change_recorded=bool(sp.get("dose_change_recorded", False)),
    )

    events = tuple(
        EventInfo(
            coded_term=ev["coded_term"],
            onset_date=ev.get("onset_date"),
            end_date=ev.get("end_date"),
            seriousness_hospitalisation=bool(ev.get("seriousness_hospitalisation", False)),
            outcome=ev.get("outcome", "unknown"),
            dechallenge=ev.get("dechallenge", "unknown"),
            causality=ev.get("causality", "unknown"),
            causality_rationale=ev.get("causality_rationale", ""),
            listedness=ev.get("listedness", "unknown"),
            label_version=ev.get("label_version"),
            listedness_basis=ev.get("listedness_basis", ""),
        )
        for ev in raw.get("events", [])
    )

    docs = tuple(
        SourceDoc(
            doc_id=d["doc_id"],
            doc_type=d.get("doc_type", "source"),
            date=d.get("date", ""),
            page=int(d.get("page", 1)),
            text=d.get("text", ""),
        )
        for d in raw.get("source_documents", [])
    )

    follow_ups = tuple(
        FollowUpInfo(
            followup_id=fu["followup_id"],
            date=fu.get("date", ""),
            text=fu.get("text", ""),
            applied_in_version=fu.get("applied_in_version"),
        )
        for fu in raw.get("follow_ups", [])
    )

    return CaseRecord(
        case_id=raw["case_id"],
        version=int(raw.get("version", 1)),
        jurisdiction=raw.get("jurisdiction", "EU"),
        assessment_date=raw.get("assessment_date", ""),
        patient=patient,
        suspect_product=suspect,
        concomitant_products=tuple(raw.get("concomitant_products", [])),
        events=events,
        narrative=raw.get("narrative", ""),
        source_documents=docs,
        follow_ups=follow_ups,
        source_file=str(file_path.name),
    )


def load_labels(path: str | Path) -> tuple[LabelRef, ...]:
    """Deserialize reference labels from a JSON file."""
    file_path = Path(path)
    if not file_path.exists():
        return ()
    with file_path.open("r", encoding="utf-8") as fh:
        raw = json.load(fh)
    return tuple(
        LabelRef(
            product=item["product"],
            version=item["version"],
            jurisdiction=item["jurisdiction"],
            effective_from=item["effective_from"],
            effective_to=item.get("effective_to"),
            indications=tuple(item.get("indications", [])),
            max_daily_dose_mg=item.get("max_daily_dose_mg"),
            listed_events=tuple(item.get("listed_events", [])),
        )
        for item in raw.get("labels", [])
    )


def load_cases_from_dir(cases_dir: str | Path) -> list[CaseRecord]:
    """Load all case JSON files from a directory (skipping manifest.json)."""
    directory = Path(cases_dir)
    cases: list[CaseRecord] = []
    for file_path in sorted(directory.glob("*.json")):
        if file_path.name == "manifest.json":
            continue
        cases.append(load_case(file_path))
    return cases
