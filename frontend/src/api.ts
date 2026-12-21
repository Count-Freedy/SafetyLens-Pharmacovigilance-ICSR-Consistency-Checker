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

const STATIC_FB_KEY = "safetylens_static_feedback_v1";
const IS_GH_PAGES = typeof window !== "undefined" && window.location.hostname.endsWith("github.io");

let modePromise: Promise<"api" | "static"> | null = null;

async function getMode(): Promise<"api" | "static"> {
  if (IS_GH_PAGES) return "static";
  if (!modePromise) {
    modePromise = fetch("/api/overview", { method: "GET" })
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
  return IS_GH_PAGES
    ? `./data/safetylens_findings.${kind}`
    : `/api/export/${kind}`;
}

export const api = {
  overview: async () => {
    if ((await getMode()) === "api") return jsonFetch<OverviewData>("/api/overview");
    const ov = await jsonFetch<OverviewData>("./data/overview.json");
    const health = computeRuleHealth(loadStaticFeedback());
    return {
      ...ov,
      feedback_count: health.reduce((s, r) => s + r.total_reviews, 0),
      noisy_rules: health.filter((r) => r.health_status === "NOISY_REVIEW_THRESHOLD").length,
    };
  },
  findings: async (params?: { severity?: string; check_id?: string; status?: string; q?: string }) => {
    if ((await getMode()) === "api") {
      const sp = new URLSearchParams();
      if (params?.severity) sp.set("severity", params.severity);
      if (params?.check_id) sp.set("check_id", params.check_id);
      if (params?.status) sp.set("status", params.status);
      if (params?.q) sp.set("q", params.q);
      const qs = sp.toString();
      return jsonFetch<{ count: number; findings: FindingItem[] }>(`/api/findings${qs ? `?${qs}` : ""}`);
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
    (await getMode()) === "api"
      ? jsonFetch<{ cases: CaseListItem[]; ms_per_case: number }>("/api/cases")
      : jsonFetch<{ cases: CaseListItem[]; ms_per_case: number }>("./data/cases.json"),
  caseDetail: async (caseId: string) => {
    if ((await getMode()) === "api") return jsonFetch<CaseDetailData>(`/api/cases/${encodeURIComponent(caseId)}`);
    const detail = await jsonFetch<CaseDetailData>(`./data/cases/${encodeURIComponent(caseId)}.json`);
    const latest = new Map<string, FeedbackRecord>();
    loadStaticFeedback().forEach((r) => latest.set(r.finding_hash, r));
    return {
      ...detail,
      findings: detail.findings.map((f) => ({ ...f, feedback: latest.get(f.finding_hash) || null })),
    };
  },
  sampleXml: async () =>
    (await getMode()) === "api"
      ? jsonFetch<{ filename: string; content: string }>("/api/sample-xml")
      : jsonFetch<{ filename: string; content: string }>("./data/sample-xml.json"),
  sampleClean: async () =>
    (await getMode()) === "api"
      ? jsonFetch<{ filename: string; content: string }>("/api/sample-clean")
      : jsonFetch<{ filename: string; content: string }>("./data/sample-clean.json"),
  analyzeText: async (filename: string, content: string) => {
    if ((await getMode()) === "api") {
      return jsonFetch<CaseDetailData>("/api/analyze-text", {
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
      "Custom live parsing requires the Python FastAPI backend (run locally: uvicorn api.server:app). On GitHub Pages, try Load Sample E2B(R3) XML or Load Clean JSON."
    );
  },
  analyzeFile: async (file: File) => {
    if ((await getMode()) === "api") {
      const fd = new FormData();
      fd.append("file", file);
      return jsonFetch<CaseDetailData>("/api/analyze", { method: "POST", body: fd });
    }
    return api.analyzeText(file.name, await file.text());
  },
  feedback: async () => {
    if ((await getMode()) === "api") {
      return jsonFetch<{ total_events: number; records: unknown[]; rule_health: RuleHealthRow[] }>("/api/feedback");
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
    if ((await getMode()) === "api") {
      return jsonFetch<{ record: unknown; rule_health: RuleHealthRow[] }>("/api/feedback", {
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
    (await getMode()) === "api"
      ? jsonFetch<StressTestData>("/api/stress")
      : jsonFetch<StressTestData>("./data/stress.json"),
};
