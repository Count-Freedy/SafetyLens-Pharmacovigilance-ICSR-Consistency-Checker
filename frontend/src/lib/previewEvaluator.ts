import type { CaseDetailData, FindingItem, ReadinessStatus } from "../types";

export interface PreviewCaseInput {
  case_id: string;
  product: string;
  strength: string;
  dose_per_intake: string;
  frequency_text: string;
  daily_dose: string;
  indication: string;
  event: string;
  onset_date: string;
  start_date: string;
  hosp_flag: boolean;
  outcome: string;
  narrative: string;
  source_text: string;
}

const UNIT_TO_MG: Record<string, number> = {
  g: 1000,
  mg: 1,
  mcg: 0.001,
  ug: 0.001,
  "\u00b5g": 0.001,
  "\u03bcg": 0.001,
};

function parseMg(text: string): number | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(mg|g|mcg|ug|\u00b5g|\u03bcg)\b/i);
  if (!m) return null;
  const num = parseFloat(m[1].replace(",", "."));
  const unit = m[2].toLowerCase();
  const mult = UNIT_TO_MG[unit];
  if (!Number.isFinite(num) || !mult) return null;
  return num * mult;
}

function detectFreqPerDay(text: string): { count: number; phrase: string } | null {
  const patterns: [RegExp, number][] = [
    [/\b(?:four times daily|4 times daily|qid|q6h|every 6 hours)\b/i, 4],
    [/\b(?:three times daily|3 times daily|tid|q8h|every 8 hours)\b/i, 3],
    [/\b(?:twice daily|two times daily|2 times daily|bid|q12h|every 12 hours)\b/i, 2],
    [/\b(?:once daily|one time daily|each morning|daily|qd|od|q24h|every 24 hours)\b/i, 1],
  ];
  for (const [re, count] of patterns) {
    const m = text.match(re);
    if (m) return { count, phrase: m[0] };
  }
  return null;
}

function isNegatedOrHistorical(sentence: string, matchIndex: number): boolean {
  const prefix = sentence.slice(Math.max(0, matchIndex - 55), matchIndex).toLowerCase();
  const suffix = sentence.slice(matchIndex, Math.min(sentence.length, matchIndex + 40)).toLowerCase();
  if (/\b(?:no|not|without|never|denied|denies|declined)\b/.test(prefix)) return true;
  if (/\b(?:ruled out|not required|unnecessary|no evidence)\b/.test(suffix)) return true;
  if (/\b(?:prior|previous|history of|in 20(?:1\d|0\d)|in 19\d\d)\b/.test(prefix)) return true;
  return false;
}

function shortHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function formatMg(mg: number): string {
  return Number.isInteger(mg) ? `${mg} mg` : `${Number(mg.toFixed(4))} mg`;
}

/**
 * Honest, lightweight client-side preview evaluator for core rules (C1, C3, C5, C6).
 * Used ONLY when the Python FastAPI backend is unreachable (e.g., static GitHub Pages).
 */
export function runClientPreview(input: PreviewCaseInput): CaseDetailData {
  const t0 = performance.now();
  const findings: FindingItem[] = [];
  const combined = [
    { loc: "Narrative (v1)", text: input.narrative },
    { loc: "Source Document (LIVE-DOC-01, p.1)", text: input.source_text },
  ];

  // C1: Strength mismatch
  const structuredMg = parseMg(input.strength);
  if (structuredMg !== null) {
    const seen = new Set<string>();
    for (const src of combined) {
      const sentences = src.text.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        const mention = s.match(/(\d+(?:[.,]\d+)?)\s*(mg|g|mcg|ug|\u00b5g|\u03bcg)\b/i);
        if (!mention) continue;
        const textMg = parseMg(mention[0]);
        if (textMg === null || Math.abs(textMg - structuredMg) <= 1e-4) continue;
        const key = `${src.loc}:${textMg}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const ratio = Math.max(structuredMg / textMg, textMg / structuredMg);
        const is10x = Math.abs(ratio - 10) < 0.01 || Math.abs(ratio - 100) < 0.01;
        const tags = is10x ? ["possible_ocr_zero_shift"] : [];
        findings.push({
          check_id: "C1",
          case_id: input.case_id,
          severity: is10x ? "CRITICAL" : "HIGH",
          risk_score: is10x ? 80 : 68,
          what_was_found: `Structured strength is ${formatMg(structuredMg)}, while text states '${mention[0]}' (${formatMg(textMg)}).`,
          why_flagged: "Both values look valid standalone so format checks pass, but conflicting strengths distort exposure assessment.",
          where_evidence_is: `Case field suspect_product.strength (v1) vs ${src.loc}: "${s.trim()}"`,
          what_remains_uncertain: is10x
            ? `Values differ by ${Math.round(ratio)}\u00d7 (${formatMg(structuredMg)} vs ${formatMg(textMg)}), consistent with a zero-drop or OCR error.`
            : "Confirm whether a titration or later correction applies before updating structured fields.",
          what_needs_review: `Confirm the actual strength of ${input.product} and whether derived daily dose needs review.`,
          uncertainty_tags: tags,
          related_case_ids: [],
          finding_hash: shortHash(`C1|${input.case_id}|${key}`),
        });
      }
    }
  }

  // C3: Frequency wording mismatch
  const structuredFreq = detectFreqPerDay(input.frequency_text);
  if (structuredFreq) {
    const seen = new Set<string>();
    for (const src of combined) {
      const f = detectFreqPerDay(src.text);
      if (f && f.count !== structuredFreq.count) {
        const key = `${src.loc}:${f.count}`;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          check_id: "C3",
          case_id: input.case_id,
          severity: "HIGH",
          risk_score: 76,
          what_was_found: `Structured frequency is '${input.frequency_text}' (${structuredFreq.count}\u00d7/day), while text says '${f.phrase}' (${f.count}\u00d7/day).`,
          why_flagged: "Conflicting dosing frequency changes calculated daily exposure significantly.",
          where_evidence_is: `Case field suspect_product.frequency_text (v1) vs ${src.loc}: "${src.text.trim()}"`,
          what_remains_uncertain: "Could reflect a legitimate regimen change over time rather than a data-entry error.",
          what_needs_review: "Verify the dosing frequency active at event onset and align structured fields.",
          uncertainty_tags: ["regimen_change_possible"],
          related_case_ids: [],
          finding_hash: shortHash(`C3|${input.case_id}|${key}`),
        });
      }
    }
  }

  // C5: Hospitalisation seriousness w/ basic ConText negation/history guard
  if (!input.hosp_flag) {
    const hospRe = /\b(?:hospitalis(?:ed|ation)|hospitaliz(?:ed|ation)|admitted via emergency|inpatient admission|admitted to hospital)\b/i;
    for (const src of combined) {
      const sentences = src.text.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        const m = hospRe.exec(s);
        if (!m || isNegatedOrHistorical(s, m.index)) continue;
        findings.push({
          check_id: "C5",
          case_id: input.case_id,
          severity: "CRITICAL",
          risk_score: 92,
          what_was_found: `Text references hospitalisation ('${m[0]}'), while seriousness_hospitalisation is false.`,
          why_flagged: "Understated seriousness can delay expedited regulatory reporting timelines.",
          where_evidence_is: `Case field events[0].seriousness_hospitalisation=false (v1) vs ${src.loc}: "${s.trim()}"`,
          what_remains_uncertain: "Confirm whether this was an inpatient admission vs brief ED observation or historical stay.",
          what_needs_review: "Does the documented evidence support selecting the hospitalisation seriousness criterion?",
          uncertainty_tags: ["ed_vs_inpatient_ambiguity"],
          related_case_ids: [],
          finding_hash: shortHash(`C5|${input.case_id}|${src.loc}`),
        });
        break;
      }
    }
  }

  // C6: Outcome conflict
  if (input.outcome.toLowerCase() === "recovered") {
    const unresRe = /\b(?:not fully resolved|still ongoing|ongoing|not recovered|unresolved|persistent symptoms)\b/i;
    for (const src of combined) {
      const sentences = src.text.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        const m = unresRe.exec(s);
        if (!m || isNegatedOrHistorical(s, m.index)) continue;
        findings.push({
          check_id: "C6",
          case_id: input.case_id,
          severity: "CRITICAL",
          risk_score: 84,
          what_was_found: `Outcome is coded 'recovered', while text says '${m[0]}'.`,
          why_flagged: "Overstating recovery masks persistent or ongoing patient harm.",
          where_evidence_is: `Case field events[0].outcome='recovered' (v1) vs ${src.loc}: "${s.trim()}"`,
          what_remains_uncertain: "A later follow-up may confirm resolution after the quoted document date.",
          what_needs_review: "Confirm the latest known patient outcome and update coded status if still recovering.",
          uncertainty_tags: ["potential_later_followup"],
          related_case_ids: [],
          finding_hash: shortHash(`C6|${input.case_id}|${src.loc}`),
        });
        break;
      }
    }
  }

  const maxRisk = findings.reduce((acc, f) => Math.max(acc, f.risk_score), 0);
  const status: ReadinessStatus =
    maxRisk >= 80 ? "HOLD_BEFORE_LOCK" : findings.length > 0 ? "REVIEW_RECOMMENDED" : "READY_TO_LOCK";

  const filled = [
    input.product,
    input.strength,
    input.frequency_text,
    input.indication,
    input.onset_date,
    input.outcome !== "unknown" ? input.outcome : "",
    input.narrative,
  ].filter(Boolean).length;
  const completeness = Number((filled / 7).toFixed(2));
  const consistency = Math.max(0, 100 - maxRisk);

  const timeline = [
    input.start_date ? { date: input.start_date, label: "Tx Start", kind: "start" } : null,
    input.onset_date ? { date: input.onset_date, label: "Event Onset", kind: "onset" } : null,
    { date: "2026-06-15", label: "Preview Run", kind: "assessed" },
  ].filter((x): x is { date: string; label: string; kind: string } => Boolean(x));

  return {
    case: {
      case_id: input.case_id,
      version: 1,
      jurisdiction: "EU",
      assessment_date: "2026-06-15",
      patient: { age: 48, sex: "female", medical_history: [] },
      suspect_product: {
        name: input.product,
        strength: input.strength,
        dose_per_intake: input.dose_per_intake,
        frequency_text: input.frequency_text,
        daily_dose: input.daily_dose,
        indication: input.indication,
        start_date: input.start_date,
        end_date: null,
        previous_names: [],
      },
      concomitant_products: [],
      events: [
        {
          coded_term: input.event,
          onset_date: input.onset_date,
          end_date: null,
          seriousness_hospitalisation: input.hosp_flag,
          outcome: input.outcome,
          dechallenge: "unknown",
          causality: "possible",
          causality_rationale: "",
          listedness: "unknown",
          label_version: null,
          listedness_basis: "",
        },
      ],
      narrative: input.narrative,
      source_documents: [
        { doc_id: "LIVE-DOC-01", doc_type: "source document", date: "2026-06-10", page: 1, text: input.source_text },
      ],
      follow_ups: [],
    },
    readiness: {
      case_id: input.case_id,
      completeness_score: completeness,
      well_documented: completeness >= 0.8,
      missing_fields: input.outcome === "unknown" ? ["outcome"] : [],
      consistency_score: consistency,
      max_finding_risk: maxRisk,
      findings_count: findings.length,
      status,
      triggered_checks: Array.from(new Set(findings.map((f) => f.check_id))),
    },
    timeline,
    findings,
    elapsed_ms: Number((performance.now() - t0).toFixed(3)),
  };
}
