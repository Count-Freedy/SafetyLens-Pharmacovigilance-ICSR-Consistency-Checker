export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type ReadinessStatus = "HOLD_BEFORE_LOCK" | "REVIEW_RECOMMENDED" | "READY_TO_LOCK";
export type FeedbackDecision = "confirmed" | "dismissed" | "needs_followup";

export interface CaseReadiness {
  case_id: string;
  completeness_score: number;
  well_documented: boolean;
  missing_fields: string[];
  consistency_score: number;
  max_finding_risk: number;
  findings_count: number;
  status: ReadinessStatus;
  triggered_checks: string[];
}

export interface GraphLink {
  source: string;
  target: string;
  check_id: string;
}

export interface CheckEvalRow {
  check_id: string;
  TP: number;
  FP: number;
  FN: number;
  precision: number;
  recall: number;
  f1: number;
  f2: number;
}

export interface OverviewData {
  version: string;
  cases_checked: number;
  findings_count: number;
  severity_counts: Record<Severity, number>;
  status_counts: Record<ReadinessStatus, number>;
  check_counts: { check_id: string; count: number }[];
  ms_per_case: number;
  p95_ms_per_case: number;
  clean_fpr: number;
  micro_f1: number;
  micro_f2: number;
  micro_precision: number;
  micro_recall: number;
  feedback_count: number;
  noisy_rules: number;
  readiness: CaseReadiness[];
  links: GraphLink[];
  evaluation_checks: CheckEvalRow[];
}

export interface TimelinePoint {
  date: string;
  label: string;
  kind: string;
}

export interface FeedbackRecord {
  timestamp: string;
  case_id: string;
  check_id: string;
  finding_hash: string;
  decision: FeedbackDecision;
  reviewer_note: string;
}

export interface FindingItem {
  check_id: string;
  case_id: string;
  severity: Severity;
  risk_score: number;
  what_was_found: string;
  why_flagged: string;
  where_evidence_is: string;
  what_remains_uncertain: string;
  what_needs_review: string;
  uncertainty_tags: string[];
  related_case_ids: string[];
  finding_hash: string;
  readiness_status?: ReadinessStatus;
  feedback?: FeedbackRecord | null;
  timeline?: TimelinePoint[];
}

export interface CaseListItem {
  case_id: string;
  version: number;
  jurisdiction: string;
  product: string;
  event: string;
  age: number | null;
  sex: string;
  assessment_date: string;
  readiness: CaseReadiness;
}

export interface CaseDetailData {
  case: {
    case_id: string;
    version: number;
    jurisdiction: string;
    assessment_date: string;
    patient: { age: number | null; sex: string; medical_history: string[]; age_is_estimate?: boolean };
    suspect_product: {
      name: string;
      strength: string | null;
      dose_per_intake: string | null;
      frequency_text: string | null;
      daily_dose: string | null;
      indication: string | null;
      start_date: string | null;
      end_date: string | null;
      previous_names: string[];
    };
    concomitant_products: string[];
    events: {
      coded_term: string;
      onset_date: string | null;
      end_date: string | null;
      seriousness_hospitalisation: boolean;
      outcome: string;
      dechallenge: string;
      causality: string;
      causality_rationale: string;
      listedness: string;
      label_version: string | null;
      listedness_basis: string;
    }[];
    narrative: string;
    source_documents: { doc_id: string; doc_type: string; date: string; page: number; text: string }[];
    follow_ups: { followup_id: string; date: string; text: string }[];
  };
  readiness: CaseReadiness;
  timeline: TimelinePoint[];
  findings: FindingItem[];
  elapsed_ms?: number;
}

export interface RuleHealthRow {
  check_id: string;
  total_reviews: number;
  confirmed: number;
  dismissed: number;
  needs_followup: number;
  reviewer_precision: number | null;
  health_status: string;
}

export interface StressTestData {
  channels: {
    channel: string;
    cases_tested: number;
    TP: number;
    FP: number;
    FN: number;
    precision: number;
    recall: number;
    f1: number;
    notes: string;
  }[];
  low_prevalence: {
    total: number;
    positive_cases: number;
    flagged_cases: number;
    tp: number;
    fp: number;
    fn: number;
    precision: number;
    recall: number;
    fpr: number;
  };
  missed_examples: string[];
}
