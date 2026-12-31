import type {
  CaseDetailData,
  CaseListItem,
  FeedbackDecision,
  FeedbackRecord,
  FindingItem,
  OverviewData,
  RuleHealthRow,
  StressTestData,
} from "./types";
import { runClientPreview, type PreviewCaseInput } from "./lib/previewEvaluator";

const STATIC_FB_KEY = "safetylens_static_feedback_v1";
const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || "").replace(/\/+$/, "");
const IS_GH_PAGES = typeof window !== "undefined" && window.location.hostname.endsWith("github.io");

let modePromise: Promise<"api" | "static"> | null = null;

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export async function getApiMode(): Promise<"api" | "static"> {
  if (IS_GH_PAGES && !API_BASE) return "static";
  if (!modePromise) {
    modePromise = fetch(apiUrl("/api/overview"), { method: "GET" })
      .then((r) => (r.ok ? "api" : "static"))
      .catch(() => "static");
  }
  return modePromise;
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

function loadStaticFeedback(): FeedbackRecord[] {
  try {
    return JSON.parse(localStorage.getItem(STATIC_FB_KEY) || "[]") as FeedbackRecord[];
  } catch {
    return [];
  }
}

function computeRuleHealth(records: FeedbackRecord[]): RuleHealthRow[] {
  const latest = new Map<string, FeedbackRecord>();
  records.forEach((r) => latest.set(r.finding_hash, r));
  const grouped = new Map<string, { confirmed: number; dismissed: number; needs_followup: number }>();
  latest.forEach((r) => {
    const cur = grouped.get(r.check_id) || { confirmed: 0, dismissed: 0, needs_followup: 0 };
    cur[r.decision]++;
    grouped.set(r.check_id, cur);
  });
  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([check_id, st]) => {
      const decisive = st.confirmed + st.dismissed;
      const total = decisive + st.needs_followup;
      const prec = decisive > 0 ? st.confirmed / decisive : null;
      const health_status =
        decisive < 3
          ? "INSUFFICIENT_DATA"
          : prec !== null && prec < 0.6
            ? "NOISY_REVIEW_THRESHOLD"
            : "HEALTHY";
      return {
        check_id,
        total_reviews: total,
        confirmed: st.confirmed,
        dismissed: st.dismissed,
        needs_followup: st.needs_followup,
        reviewer_precision: prec !== null ? Math.round(prec * 1000) / 1000 : null,
        health_status,
      };
    });
}

export function getExportUrl(kind: "csv" | "json"): string {
  return IS_GH_PAGES && !API_BASE ? `./data/safetylens_findings.${kind}` : apiUrl(`/api/export/${kind}`);
}

export const api = {
  mode: getApiMode,
  overview: async () => {
    if ((await getApiMode()) === "api") return jsonFetch<OverviewData>(apiUrl("/api/overview"));
    const ov = await jsonFetch<OverviewData>("./data/overview.json");
    const health = computeRuleHealth(loadStaticFeedback());
    return {
      ...ov,
      feedback_count: health.reduce((s, r) => s + r.total_reviews, 0),
      noisy_rules: health.filter((r) => r.health_status === "NOISY_REVIEW_THRESHOLD").length,
    };
  },
  findings: async (params?: { severity?: string; check_id?: string; status?: string; q?: string }) => {
    if ((await getApiMode()) === "api") {
      const sp = new URLSearchParams();
      if (params?.severity) sp.set("severity", params.severity);
      if (params?.check_id) sp.set("check_id", params.check_id);
      if (params?.status) sp.set("status", params.status);
      if (params?.q) sp.set("q", params.q);
      const qs = sp.toString();
      return jsonFetch<{ count: number; findings: FindingItem[] }>(apiUrl(`/api/findings${qs ? `?${qs}` : ""}`));
    }
    const data = await jsonFetch<{ count: number; findings: FindingItem[] }>("./data/findings.json");
    const latest = new Map<string, FeedbackRecord>();
    loadStaticFeedback().forEach((r) => latest.set(r.finding_hash, r));
    return {
      count: data.count,
      findings: data.findings.map((f) => ({ ...f, feedback: latest.get(f.finding_hash) || null })),
    };
  },
  cases: async () =>
    (await getApiMode()) === "api"
      ? jsonFetch<{ cases: CaseListItem[]; ms_per_case: number }>(apiUrl("/api/cases"))
      : jsonFetch<{ cases: CaseListItem[]; ms_per_case: number }>("./data/cases.json"),
  caseDetail: async (caseId: string) => {
    if ((await getApiMode()) === "api") {
      return jsonFetch<CaseDetailData>(apiUrl(`/api/cases/${encodeURIComponent(caseId)}`));
    }
    const detail = await jsonFetch<CaseDetailData>(`./data/cases/${encodeURIComponent(caseId)}.json`);
    const latest = new Map<string, FeedbackRecord>();
    loadStaticFeedback().forEach((r) => latest.set(r.finding_hash, r));
    return {
      ...detail,
      findings: detail.findings.map((f) => ({ ...f, feedback: latest.get(f.finding_hash) || null })),
    };
  },
  sampleXml: async () =>
    (await getApiMode()) === "api"
      ? jsonFetch<{ filename: string; content: string }>(apiUrl("/api/sample-xml"))
      : jsonFetch<{ filename: string; content: string }>("./data/sample-xml.json"),
  sampleClean: async () =>
    (await getApiMode()) === "api"
      ? jsonFetch<{ filename: string; content: string }>(apiUrl("/api/sample-clean"))
      : jsonFetch<{ filename: string; content: string }>("./data/sample-clean.json"),
  analyzeText: async (filename: string, content: string) => {
    if ((await getApiMode()) === "api") {
      return jsonFetch<CaseDetailData>(apiUrl("/api/analyze-text"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename, content }),
      });
    }
    if (content.includes("EU-SAFETYLENS-XML-001")) {
      return jsonFetch<CaseDetailData>("./data/sample-xml-result.json");
    }
    if (content.includes("CLN-001")) {
      return jsonFetch<CaseDetailData>("./data/sample-clean-result.json");
    }
    throw new Error(
      "Full 15-rule custom JSON/XML parsing requires the Python FastAPI backend (uvicorn api.server:app). In Static Preview Mode, use the Guided Form for live C1/C3/C5/C6 preview checks or load a sample preset."
    );
  },
  analyzePreviewForm: async (input: PreviewCaseInput): Promise<{ result: CaseDetailData; mode: "api" | "static" }> => {
    const mode = await getApiMode();
    if (mode === "api") {
      const payload = {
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
      };
      const result = await jsonFetch<CaseDetailData>(apiUrl("/api/analyze-text"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: `${input.case_id}.json`, content: JSON.stringify(payload, null, 2) }),
      });
      return { result, mode: "api" };
    }
    return { result: runClientPreview(input), mode: "static" };
  },
  analyzeFile: async (file: File) => {
    if ((await getApiMode()) === "api") {
      const fd = new FormData();
      fd.append("file", file);
      return jsonFetch<CaseDetailData>(apiUrl("/api/analyze"), { method: "POST", body: fd });
    }
    return api.analyzeText(file.name, await file.text());
  },
  feedback: async () => {
    if ((await getApiMode()) === "api") {
      return jsonFetch<{ total_events: number; records: unknown[]; rule_health: RuleHealthRow[] }>(apiUrl("/api/feedback"));
    }
    const recs = loadStaticFeedback();
    return { total_events: recs.length, records: [...recs].reverse(), rule_health: computeRuleHealth(recs) };
  },
  submitFeedback: async (payload: {
    case_id: string;
    check_id: string;
    finding_hash: string;
    decision: FeedbackDecision;
    reviewer_note?: string;
  }) => {
    if ((await getApiMode()) === "api") {
      return jsonFetch<{ record: unknown; rule_health: RuleHealthRow[] }>(apiUrl("/api/feedback"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }
    const rec: FeedbackRecord = {
      timestamp: new Date().toISOString(),
      case_id: payload.case_id,
      check_id: payload.check_id,
      finding_hash: payload.finding_hash,
      decision: payload.decision,
      reviewer_note: payload.reviewer_note || "",
    };
    const next = [...loadStaticFeedback(), rec];
    localStorage.setItem(STATIC_FB_KEY, JSON.stringify(next));
    return { record: rec, rule_health: computeRuleHealth(next) };
  },
  stress: async () =>
    (await getApiMode()) === "api"
      ? jsonFetch<StressTestData>(apiUrl("/api/stress"))
      : jsonFetch<StressTestData>("./data/stress.json"),
};
