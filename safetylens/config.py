"""Typed TOML configuration loader for SafetyLens."""

from __future__ import annotations

import tomllib
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class PathsConfig:
    cases_dir: Path
    manifest_file: Path
    labels_file: Path
    feedback_file: Path
    reports_dir: Path
    evaluation_doc: Path


@dataclass(frozen=True)
class ParsingConfig:
    date_order: str
    default_year: int
    unit_aliases: dict[str, str]
    unit_to_mg: dict[str, Decimal]
    number_words: dict[str, Decimal]


@dataclass(frozen=True)
class ThresholdsConfig:
    dose_relative_tolerance: float
    dose_absolute_tolerance_mg: float
    ocr_ratio_candidates: list[float]
    ocr_ratio_tolerance: float
    duplicate_similarity_threshold: float
    duplicate_onset_window_days: int
    duplicate_age_tolerance_years: int
    comparable_case_onset_window_days: int
    min_feedback_for_health_alert: int
    noisy_rule_precision_threshold: float
    hospitalisation_historical_year_cutoff: int


@dataclass(frozen=True)
class RiskWeightsConfig:
    patient_safety: float
    regulatory_compliance: float
    case_quality: float


@dataclass(frozen=True)
class SeverityBandsConfig:
    critical: int
    high: int
    medium: int


@dataclass(frozen=True)
class FiltersConfig:
    enabled_checks: list[str]
    min_severity: str


@dataclass(frozen=True)
class ContextLexicon:
    negation_triggers: list[str]
    pseudo_negation_triggers: list[str]
    historical_triggers: list[str]
    clause_terminators: list[str]
    negation_window_chars: int


@dataclass(frozen=True)
class LexiconsConfig:
    frequency_per_day: dict[str, int]
    context: ContextLexicon
    hospitalisation_keywords: list[str]
    hospitalisation_ambiguous_keywords: list[str]
    outcome_recovered_values: list[str]
    outcome_conflict_phrases: list[str]
    dechallenge_positive_phrases: list[str]
    dechallenge_stop_phrases: list[str]
    dechallenge_unknown_values: list[str]
    symptom_concepts: dict[str, list[str]]
    medical_conditions: dict[str, list[str]]
    no_history_phrases: list[str]
    dose_change_phrases: list[str]
    formulation_words: list[str]
    date_role_keywords: dict[str, list[str]]
    correction_markers: list[str]
    composite_event_coverage: dict[str, list[str]]
    generic_product_tokens: list[str]


@dataclass(frozen=True)
class LLMExplainerConfig:
    enabled: bool = False
    provider: str = "none"
    model: str = ""
    api_key_env_var: str = "SAFETYLENS_LLM_API_KEY"


@dataclass(frozen=True)
class ReadinessConfig:
    hold_risk_threshold: int = 80
    review_risk_threshold: int = 35
    penalty_missing_onset: float = 0.50
    penalty_missing_age: float = 0.70
    penalty_missing_sex: float = 0.70
    penalty_missing_indication: float = 0.70
    penalty_missing_outcome: float = 0.70
    penalty_missing_dose: float = 0.90
    penalty_missing_narrative: float = 0.90
    well_documented_threshold: float = 0.80


@dataclass(frozen=True)
class StressTestConfig:
    seed: int = 42
    low_prevalence_total: int = 100
    low_prevalence_error_rate: float = 0.10


@dataclass(frozen=True)
class AppConfig:
    root_dir: Path
    paths: PathsConfig
    parsing: ParsingConfig
    thresholds: ThresholdsConfig
    risk_weights: RiskWeightsConfig
    severity_bands: SeverityBandsConfig
    check_risk_profiles: dict[str, tuple[int, int, int]]
    filters: FiltersConfig
    lexicons: LexiconsConfig
    duplicate_weights: dict[str, float]
    llm_explainer: LLMExplainerConfig = field(default_factory=LLMExplainerConfig)
    readiness: ReadinessConfig = field(default_factory=ReadinessConfig)
    stress_test: StressTestConfig = field(default_factory=StressTestConfig)


def _resolve(root: Path, rel_path: str) -> Path:
    path = Path(rel_path)
    return path if path.is_absolute() else (root / path)


def _require(mapping: dict[str, Any], key: str, section: str) -> Any:
    if key not in mapping:
        raise KeyError(f"Missing required config key '{section}.{key}'")
    return mapping[key]


def load_config(config_path: str | Path = "config.toml") -> AppConfig:
    """Load and validate configuration from a TOML file."""
    path = Path(config_path).resolve()
    if not path.exists():
        raise FileNotFoundError(f"Configuration file not found: {path}")

    with path.open("rb") as fh:
        raw = tomllib.load(fh)

    root = path.parent

    p = _require(raw, "paths", "root")
    paths = PathsConfig(
        cases_dir=_resolve(root, _require(p, "cases_dir", "paths")),
        manifest_file=_resolve(root, _require(p, "manifest_file", "paths")),
        labels_file=_resolve(root, _require(p, "labels_file", "paths")),
        feedback_file=_resolve(root, _require(p, "feedback_file", "paths")),
        reports_dir=_resolve(root, _require(p, "reports_dir", "paths")),
        evaluation_doc=_resolve(root, _require(p, "evaluation_doc", "paths")),
    )

    pr = _require(raw, "parsing", "root")
    parsing = ParsingConfig(
        date_order=str(_require(pr, "date_order", "parsing")).upper(),
        default_year=int(_require(pr, "default_year", "parsing")),
        unit_aliases={k.lower(): v.lower() for k, v in pr.get("unit_aliases", {}).items()},
        unit_to_mg={k.lower(): Decimal(str(v)) for k, v in pr.get("unit_to_mg", {}).items()},
        number_words={k.lower(): Decimal(str(v)) for k, v in pr.get("number_words", {}).items()},
    )
    if parsing.date_order not in {"DMY", "MDY"}:
        raise ValueError(f"Invalid parsing.date_order: {parsing.date_order!r}")

    th = _require(raw, "thresholds", "root")
    thresholds = ThresholdsConfig(
        dose_relative_tolerance=float(_require(th, "dose_relative_tolerance", "thresholds")),
        dose_absolute_tolerance_mg=float(_require(th, "dose_absolute_tolerance_mg", "thresholds")),
        ocr_ratio_candidates=[float(x) for x in th.get("ocr_ratio_candidates", [10.0, 0.1])],
        ocr_ratio_tolerance=float(th.get("ocr_ratio_tolerance", 0.02)),
        duplicate_similarity_threshold=float(_require(th, "duplicate_similarity_threshold", "thresholds")),
        duplicate_onset_window_days=int(_require(th, "duplicate_onset_window_days", "thresholds")),
        duplicate_age_tolerance_years=int(_require(th, "duplicate_age_tolerance_years", "thresholds")),
        comparable_case_onset_window_days=int(_require(th, "comparable_case_onset_window_days", "thresholds")),
        min_feedback_for_health_alert=int(_require(th, "min_feedback_for_health_alert", "thresholds")),
        noisy_rule_precision_threshold=float(_require(th, "noisy_rule_precision_threshold", "thresholds")),
        hospitalisation_historical_year_cutoff=int(th.get("hospitalisation_historical_year_cutoff", 2024)),
    )

    rw = _require(raw, "risk_weights", "root")
    risk_weights = RiskWeightsConfig(
        patient_safety=float(_require(rw, "patient_safety", "risk_weights")),
        regulatory_compliance=float(_require(rw, "regulatory_compliance", "risk_weights")),
        case_quality=float(_require(rw, "case_quality", "risk_weights")),
    )

    sb = _require(raw, "severity_bands", "root")
    severity_bands = SeverityBandsConfig(
        critical=int(_require(sb, "critical", "severity_bands")),
        high=int(_require(sb, "high", "severity_bands")),
        medium=int(_require(sb, "medium", "severity_bands")),
    )

    profiles_raw = _require(raw, "check_risk_profiles", "root")
    check_risk_profiles = {
        k: (int(v[0]), int(v[1]), int(v[2])) for k, v in profiles_raw.items()
    }

    fl = _require(raw, "filters", "root")
    filters = FiltersConfig(
        enabled_checks=[str(c).upper() for c in fl.get("enabled_checks", [])],
        min_severity=str(fl.get("min_severity", "LOW")).upper(),
    )

    lx = _require(raw, "lexicons", "root")
    ctx_raw = _require(lx, "context", "lexicons")
    context = ContextLexicon(
        negation_triggers=[s.lower() for s in ctx_raw.get("negation_triggers", [])],
        pseudo_negation_triggers=[s.lower() for s in ctx_raw.get("pseudo_negation_triggers", [])],
        historical_triggers=[s.lower() for s in ctx_raw.get("historical_triggers", [])],
        clause_terminators=[s.lower() for s in ctx_raw.get("clause_terminators", [])],
        negation_window_chars=int(ctx_raw.get("negation_window_chars", 55)),
    )

    hosp = lx.get("hospitalisation", {})
    outc = lx.get("outcome", {})
    dech = lx.get("dechallenge", {})
    unsup = lx.get("unsupported_assertions", {})
    dc = lx.get("dose_change_keywords", {})
    fm = lx.get("formulation", {})
    dr = lx.get("date_roles", {})
    cm = lx.get("correction", {})
    cec = lx.get("composite_event_coverage", {})
    gpt = lx.get("generic_product_tokens", {})

    lexicons = LexiconsConfig(
        frequency_per_day={k.lower(): int(v) for k, v in lx.get("frequency_per_day", {}).items()},
        context=context,
        hospitalisation_keywords=[s.lower() for s in hosp.get("keywords", [])],
        hospitalisation_ambiguous_keywords=[s.lower() for s in hosp.get("ambiguous_keywords", [])],
        outcome_recovered_values=[s.lower() for s in outc.get("recovered_values", [])],
        outcome_conflict_phrases=[s.lower() for s in outc.get("conflict_phrases", [])],
        dechallenge_positive_phrases=[s.lower() for s in dech.get("positive_phrases", [])],
        dechallenge_stop_phrases=[s.lower() for s in dech.get("stop_phrases", [])],
        dechallenge_unknown_values=[s.lower() for s in dech.get("unknown_values", [])],
        symptom_concepts={k.lower(): [s.lower() for s in v] for k, v in lx.get("symptom_concepts", {}).items()},
        medical_conditions={k.lower(): [s.lower() for s in v] for k, v in lx.get("medical_conditions", {}).items()},
        no_history_phrases=[s.lower() for s in unsup.get("no_history_phrases", [])],
        dose_change_phrases=[s.lower() for s in dc.get("phrases", [])],
        formulation_words=[s.lower() for s in fm.get("words", [])],
        date_role_keywords={k.lower(): [s.lower() for s in v] for k, v in dr.items()},
        correction_markers=[s.lower() for s in cm.get("markers", [])],
        composite_event_coverage={k.lower(): [s.lower() for s in v] for k, v in cec.items()},
        generic_product_tokens=[s.lower() for s in gpt.get("tokens", [])],
    )

    dw_raw = raw.get("duplicate_weights", {})
    duplicate_weights = (
        {k: float(v) for k, v in dw_raw.items()}
        if dw_raw
        else {"product": 0.30, "event": 0.25, "onset_date": 0.20, "sex": 0.15, "age": 0.10}
    )

    llm_raw = raw.get("llm_explainer", {})
    llm_explainer = LLMExplainerConfig(
        enabled=bool(llm_raw.get("enabled", False)),
        provider=str(llm_raw.get("provider", "none")),
        model=str(llm_raw.get("model", "")),
        api_key_env_var=str(llm_raw.get("api_key_env_var", "SAFETYLENS_LLM_API_KEY")),
    )

    rd_raw = raw.get("readiness", {})
    readiness = ReadinessConfig(
        hold_risk_threshold=int(rd_raw.get("hold_risk_threshold", 80)),
        review_risk_threshold=int(rd_raw.get("review_risk_threshold", 35)),
        penalty_missing_onset=float(rd_raw.get("penalty_missing_onset", 0.50)),
        penalty_missing_age=float(rd_raw.get("penalty_missing_age", 0.70)),
        penalty_missing_sex=float(rd_raw.get("penalty_missing_sex", 0.70)),
        penalty_missing_indication=float(rd_raw.get("penalty_missing_indication", 0.70)),
        penalty_missing_outcome=float(rd_raw.get("penalty_missing_outcome", 0.70)),
        penalty_missing_dose=float(rd_raw.get("penalty_missing_dose", 0.90)),
        penalty_missing_narrative=float(rd_raw.get("penalty_missing_narrative", 0.90)),
        well_documented_threshold=float(rd_raw.get("well_documented_threshold", 0.80)),
    )

    st_raw = raw.get("stress_test", {})
    stress_test = StressTestConfig(
        seed=int(st_raw.get("seed", 42)),
        low_prevalence_total=int(st_raw.get("low_prevalence_total", 100)),
        low_prevalence_error_rate=float(st_raw.get("low_prevalence_error_rate", 0.10)),
    )

    return AppConfig(
        root_dir=root,
        paths=paths,
        parsing=parsing,
        thresholds=thresholds,
        risk_weights=risk_weights,
        severity_bands=severity_bands,
        check_risk_profiles=check_risk_profiles,
        filters=filters,
        lexicons=lexicons,
        duplicate_weights=duplicate_weights,
        llm_explainer=llm_explainer,
        readiness=readiness,
        stress_test=stress_test,
    )
