"""C14: Fuzzy duplicate and related-case detection across a batch of ICSRs."""

from __future__ import annotations

from difflib import SequenceMatcher

from safetylens.config import AppConfig
from safetylens.models import CaseRecord, EvidenceSpan, Finding, LabelRef
from safetylens.parsers.dates import parse_structured_date
from safetylens.scoring import make_finding


def _sim(a: str, b: str) -> float:
    return SequenceMatcher(None, a.strip().lower(), b.strip().lower()).ratio()


def _core_product_name(name: str, generic_tokens: list[str]) -> str:
    stops = set(generic_tokens)
    toks = [t for t in name.strip().lower().split() if t not in stops]
    return " ".join(toks) if toks else name.strip().lower()


def _product_sim(a: str, b: str, generic_tokens: list[str]) -> float:
    """Compare product names after stripping generic boilerplate tokens (prevents 'Product A' ≈ 'Product B')."""
    core_a = _core_product_name(a, generic_tokens)
    core_b = _core_product_name(b, generic_tokens)
    return SequenceMatcher(None, core_a, core_b).ratio()


def _pair_score_fast(
    a: CaseRecord,
    b: CaseRecord,
    core_a: str,
    core_b: str,
    da,
    db,
    config: AppConfig,
) -> tuple[float, list[str], list[str]]:
    # Fast reject using product + jurisdiction upper bound before event/date/demographic math
    prod_sim = 1.0 if core_a == core_b else SequenceMatcher(None, core_a, core_b).ratio()
    jur_sim = 1.0 if a.jurisdiction.strip().lower() == b.jurisdiction.strip().lower() else 0.0
    w = config.duplicate_weights
    max_possible = (
        w.get("product", 0.25) * prod_sim
        + w.get("jurisdiction", 0.15) * jur_sim
        + w.get("event", 0.20)
        + w.get("onset_date", 0.20)
        + w.get("sex", 0.10)
        + w.get("age", 0.10)
    )
    if max_possible < config.thresholds.duplicate_similarity_threshold:
        return max_possible, [], []
    return _pair_score_with_precomputed(a, b, prod_sim, da, db, config)


def _pair_score_with_precomputed(
    a: CaseRecord,
    b: CaseRecord,
    prod_sim: float,
    da,
    db,
    config: AppConfig,
) -> tuple[float, list[str], list[str]]:
    w = config.duplicate_weights
    matched: list[str] = []
    conflicts: list[str] = []

    if prod_sim >= 0.85:
        matched.append(f"product ({a.suspect_product.name.strip()} ≈ {b.suspect_product.name.strip()})")
    else:
        conflicts.append(f"product ({a.suspect_product.name.strip()} vs {b.suspect_product.name.strip()})")

    ev_sim, ev_a, ev_b = _best_event_sim(a, b)
    if ev_sim >= 0.80:
        matched.append(f"event ({ev_a} ≈ {ev_b})")
    else:
        conflicts.append(f"event ({ev_a} vs {ev_b})")

    onset_sim = 0.0
    if da and db:
        delta = abs((da.value - db.value).days)
        if delta <= config.thresholds.duplicate_onset_window_days:
            onset_sim = max(0.0, 1.0 - delta / max(1, config.thresholds.duplicate_onset_window_days))
            matched.append(f"onset within {delta}d ({da.value.isoformat()} vs {db.value.isoformat()})")
        else:
            conflicts.append(f"onset differs by {delta}d")

    sex_sim = 1.0 if (a.patient.sex.lower() == b.patient.sex.lower() and a.patient.sex.lower() != "unknown") else 0.0
    if sex_sim == 1.0:
        matched.append(f"sex ({a.patient.sex})")
    else:
        conflicts.append(f"sex ({a.patient.sex} vs {b.patient.sex})")

    age_sim = 0.0
    if a.patient.age is not None and b.patient.age is not None:
        gap = abs(a.patient.age - b.patient.age)
        if gap == 0:
            age_sim = 1.0
            matched.append(f"age ({a.patient.age})")
        elif gap <= 5 or ((a.patient.age_is_estimate or b.patient.age_is_estimate) and gap <= config.thresholds.duplicate_age_tolerance_years):
            age_sim = max(0.0, 1.0 - gap / max(1, config.thresholds.duplicate_age_tolerance_years))
            conflicts.append(f"age ({a.patient.age} vs {b.patient.age}, est. flag present)" if (a.patient.age_is_estimate or b.patient.age_is_estimate) else f"age ({a.patient.age} vs {b.patient.age})")
        else:
            conflicts.append(f"age ({a.patient.age} vs {b.patient.age})")

    jur_sim = 1.0 if a.jurisdiction.strip().lower() == b.jurisdiction.strip().lower() else 0.0
    if jur_sim == 1.0:
        matched.append(f"jurisdiction ({a.jurisdiction})")
    else:
        conflicts.append(f"jurisdiction ({a.jurisdiction} vs {b.jurisdiction})")

    score = (
        w.get("product", 0.25) * prod_sim
        + w.get("event", 0.20) * ev_sim
        + w.get("onset_date", 0.20) * onset_sim
        + w.get("jurisdiction", 0.15) * jur_sim
        + w.get("sex", 0.10) * sex_sim
        + w.get("age", 0.10) * age_sim
    )
    return score, matched, conflicts


def _best_event_sim(case_a: CaseRecord, case_b: CaseRecord) -> tuple[float, str, str]:
    best = (0.0, "", "")
    for ea in case_a.events:
        for eb in case_b.events:
            s = _sim(ea.coded_term, eb.coded_term)
            if s > best[0]:
                best = (s, ea.coded_term, eb.coded_term)
    return best


def check_duplicates_batch(
    cases: list[CaseRecord],
    config: AppConfig,
    labels: tuple[LabelRef, ...] = (),
) -> list[Finding]:
    """Identify potential duplicate or related case pairs using weighted fuzzy attribute matching."""
    findings: list[Finding] = []
    threshold = config.thresholds.duplicate_similarity_threshold

    # Pre-parse structured onset dates once instead of inside the O(n^2) pair loop
    parsed_onsets = [
        parse_structured_date(c.events[0].onset_date, config.parsing) if c.events else None
        for c in cases
    ]
    core_products = [
        _core_product_name(c.suspect_product.name, config.lexicons.generic_product_tokens)
        for c in cases
    ]

    for i in range(len(cases)):
        for j in range(i + 1, len(cases)):
            ca, cb = cases[i], cases[j]
            score, matched, conflicts = _pair_score_fast(
                ca, cb, core_products[i], core_products[j], parsed_onsets[i], parsed_onsets[j], config
            )
            if score < threshold:
                continue

            pct = round(score * 100)
            for primary, other in ((ca, cb), (cb, ca)):
                findings.append(
                    make_finding(
                        check_id="C14",
                        case_id=primary.case_id,
                        config=config,
                        what_was_found=(
                            f"Potential duplicate/related case detected: {primary.case_id} ↔ {other.case_id} "
                            f"(composite similarity {pct}%)."
                        ),
                        why_flagged=(
                            "Exact-ID checks miss reports entered separately with spelling differences "
                            "(e.g., UK/US terms), whitespace, or estimated vs corrected ages. "
                            f"Matched: {', '.join(matched)}."
                        ),
                        where_evidence_is=(
                            f"Case {primary.case_id} vs Case {other.case_id} — "
                            f"Conflicts/differences: {', '.join(conflicts) if conflicts else 'none'}."
                        ),
                        what_remains_uncertain=(
                            "Two distinct patients treated with the same drug can share similar demographics "
                            "and onset windows; manual duplicate verification is required."
                        ),
                        what_needs_review=(
                            f"Are {primary.case_id} and {other.case_id} the same patient/event (requiring merge "
                            "or follow-up linkage) or distinct cases?"
                        ),
                        evidence_spans=(
                            EvidenceSpan(location=f"Case {primary.case_id}", quote=", ".join(matched), version=primary.version),
                            EvidenceSpan(location=f"Case {other.case_id}", quote=", ".join(conflicts) or "exact match", version=other.version),
                        ),
                        uncertainty_tags=("fuzzy_match",),
                        related_case_ids=(other.case_id,),
                    )
                )
    return findings
