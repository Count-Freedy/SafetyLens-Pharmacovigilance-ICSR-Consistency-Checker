import type {
  CaseDetailData,
  CaseListItem,
  FeedbackDecision,
  FindingItem,
  OverviewData,
  RuleHealthRow,
  StressTestData,
} from "./types";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  overview: () => jsonFetch<OverviewData>("/api/overview"),
  findings: (params?: { severity?: string; check_id?: string; status?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.severity) sp.set("severity", params.severity);
    if (params?.check_id) sp.set("check_id", params.check_id);
    if (params?.status) sp.set("status", params.status);
    if (params?.q) sp.set("q", params.q);
    const qs = sp.toString();
    return jsonFetch<{ count: number; findings: FindingItem[] }>(`/api/findings${qs ? `?${qs}` : ""}`);
  },
  cases: () => jsonFetch<{ cases: CaseListItem[]; ms_per_case: number }>("/api/cases"),
  caseDetail: (caseId: string) => jsonFetch<CaseDetailData>(`/api/cases/${encodeURIComponent(caseId)}`),
  sampleXml: () => jsonFetch<{ filename: string; content: string }>("/api/sample-xml"),
  sampleClean: () => jsonFetch<{ filename: string; content: string }>("/api/sample-clean"),
  analyzeText: (filename: string, content: string) =>
    jsonFetch<CaseDetailData>("/api/analyze-text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, content }),
    }),
  analyzeFile: async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return jsonFetch<CaseDetailData>("/api/analyze", { method: "POST", body: fd });
  },
  feedback: () => jsonFetch<{ total_events: number; records: unknown[]; rule_health: RuleHealthRow[] }>("/api/feedback"),
  submitFeedback: (payload: {
    case_id: string;
    check_id: string;
    finding_hash: string;
    decision: FeedbackDecision;
    reviewer_note?: string;
  }) =>
    jsonFetch<{ record: unknown; rule_health: RuleHealthRow[] }>("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  stress: () => jsonFetch<StressTestData>("/api/stress"),
};
