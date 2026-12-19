"""Self-contained, zero-dependency interactive HTML reviewer workbench generator."""

from __future__ import annotations

import html
import json
from datetime import date
from pathlib import Path

from safetylens.config import AppConfig
from safetylens.engine import RunResult
from safetylens.models import CaseRecord, LabelRef
from safetylens.readiness import CaseReadiness, compute_readiness


def _build_timeline_svg(case: CaseRecord, labels: tuple[LabelRef, ...]) -> str:
    """Render a compact inline SVG timeline for drug start, event onset, stop, assessment, and label window."""
    points: list[tuple[date, str, str]] = []

    def _add(raw: str | None, label: str, color: str) -> None:
        if not raw:
            return
        try:
            d = date.fromisoformat(raw[:10])
            points.append((d, label, color))
        except ValueError:
            return

    _add(case.suspect_product.start_date, "Tx Start", "#38bdf8")
    _add(case.suspect_product.end_date, "Tx Stop", "#94a3b8")
    if case.events:
        _add(case.events[0].onset_date, "Event Onset", "#f97316")
        _add(case.events[0].end_date, "Event End", "#22c55e")
        if case.events[0].label_version:
            for lbl in labels:
                if (
                    lbl.product.lower() == case.suspect_product.name.strip().lower()
                    and lbl.jurisdiction.lower() == case.jurisdiction.strip().lower()
                    and lbl.version.lower() == case.events[0].label_version.lower()
                ):
                    _add(lbl.effective_from, f"Label {lbl.version} eff.", "#a78bfa")
                    break
    _add(case.assessment_date, "Assessed", "#facc15")

    if len(points) < 2:
        return ""

    points.sort(key=lambda x: x[0])
    min_d = points[0][0]
    max_d = points[-1][0]
    span_days = max(1, (max_d - min_d).days)
    width, height, pad = 640, 74, 48

    svg_parts = [
        f'<svg viewBox="0 0 {width} {height}" class="timeline-svg" role="img" aria-label="Case timeline for {html.escape(case.case_id)}">',
        f'<line x1="{pad}" y1="36" x2="{width - pad}" y2="36" stroke="#334155" stroke-width="2" />',
    ]

    last_x = -999.0
    stagger = 0
    for dt, lbl, color in points:
        frac = (dt - min_d).days / span_days
        x = pad + frac * (width - 2 * pad)
        stagger = (stagger + 1) % 2 if abs(x - last_x) < 76 else 0
        last_x = x
        y_lbl = 17 if stagger == 0 else 58
        y_dt = 28 if stagger == 0 else 69
        svg_parts.append(f'<circle cx="{x:.1f}" cy="36" r="5" fill="{color}" />')
        svg_parts.append(
            f'<text x="{x:.1f}" y="{y_lbl}" text-anchor="middle" fill="{color}" font-size="10" font-weight="600">{html.escape(lbl)}</text>'
        )
        svg_parts.append(
            f'<text x="{x:.1f}" y="{y_dt}" text-anchor="middle" fill="#94a3b8" font-size="9">{dt.isoformat()}</text>'
        )

    svg_parts.append("</svg>")
    return "".join(svg_parts)


def _build_quadrant_svg(readiness_items: list[CaseReadiness]) -> str:
    """Render a 2D Completeness (x) vs Consistency (y) quadrant SVG scatter chart."""
    w, h, pad_l, pad_r, pad_t, pad_b = 760, 250, 56, 24, 24, 40
    pw, ph = w - pad_l - pad_r, h - pad_t - pad_b

    def _x(comp: float) -> float:
        return pad_l + max(0.0, min(1.0, comp)) * pw

    def _y(cons: int) -> float:
        return pad_t + (1.0 - max(0, min(100, cons)) / 100.0) * ph

    color_map = {
        "HOLD_BEFORE_LOCK": "#ef4444",
        "REVIEW_RECOMMENDED": "#facc15",
        "READY_TO_LOCK": "#22c55e",
    }

    parts = [
        f'<svg viewBox="0 0 {w} {h}" class="quad-svg" role="img" aria-label="Completeness vs Consistency Quadrant">',
        f'<rect x="{pad_l}" y="{pad_t}" width="{pw}" height="{ph}" fill="#0f172a" stroke="#273449" rx="6" />',
        # Quadrant dividers (completeness 0.80, consistency 65)
        f'<line x1="{_x(0.80):.1f}" y1="{pad_t}" x2="{_x(0.80):.1f}" y2="{pad_t + ph}" stroke="#334155" stroke-dasharray="4 4" />',
        f'<line x1="{pad_l}" y1="{_y(65):.1f}" x2="{pad_l + pw}" y2="{_y(65):.1f}" stroke="#334155" stroke-dasharray="4 4" />',
        f'<text x="{_x(0.90):.1f}" y="{pad_t + 16}" text-anchor="middle" fill="#86efac" font-size="10" opacity="0.8">Complete &amp; Consistent</text>',
        f'<text x="{_x(0.90):.1f}" y="{pad_t + ph - 8}" text-anchor="middle" fill="#fca5a5" font-size="10" opacity="0.9">Complete but Inconsistent (Missed by Format Checks!)</text>',
        f'<text x="{pad_l + pw / 2:.1f}" y="{h - 10}" text-anchor="middle" fill="#94a3b8" font-size="11">Structured Completeness Score (vigiGrade-inspired, 0.0 – 1.0)</text>',
        f'<text x="16" y="{pad_t + ph / 2:.1f}" text-anchor="middle" fill="#94a3b8" font-size="11" transform="rotate(-90 16 {pad_t + ph / 2:.1f})">Consistency Score (0–100)</text>',
    ]

    # Small deterministic jitter when dots share identical coordinates
    seen_coords: dict[tuple[int, int], int] = {}
    for item in readiness_items:
        cx, cy = _x(item.completeness_score), _y(item.consistency_score)
        key = (round(cx), round(cy))
        n = seen_coords.get(key, 0)
        seen_coords[key] = n + 1
        jx = ((n % 5) - 2) * 5.0 if n > 0 else 0.0
        jy = ((n // 5) * 6.0) if n > 0 else 0.0
        col = color_map.get(item.status, "#38bdf8")
        tip = html.escape(
            f"{item.case_id} | {item.status} | Comp={item.completeness_score:.2f} | Cons={item.consistency_score}"
        )
        parts.append(
            f'<circle cx="{cx + jx:.1f}" cy="{cy + jy:.1f}" r="5.5" fill="{col}" opacity="0.88" stroke="#0b1120" stroke-width="1">'
            f'<title>{tip}</title></circle>'
        )

    parts.append("</svg>")
    return "".join(parts)


def write_html_report(
    result: RunResult,
    cases: list[CaseRecord],
    labels: tuple[LabelRef, ...],
    output_path: str | Path,
    config: AppConfig | None = None,
) -> Path:
    """Generate a single-file interactive HTML review workbench (no CDN, no server)."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    case_map = {c.case_id: c for c in cases}
    timelines = {cid: _build_timeline_svg(c, labels) for cid, c in case_map.items()}

    if config is None:
        from safetylens.config import load_config

        config = load_config("config.toml")

    readiness_items = compute_readiness(cases, result.findings, config)
    readiness_map = {r.case_id: r.status for r in readiness_items}
    hold_n = sum(1 for r in readiness_items if r.status == "HOLD_BEFORE_LOCK")
    rev_n = sum(1 for r in readiness_items if r.status == "REVIEW_RECOMMENDED")
    ready_n = sum(1 for r in readiness_items if r.status == "READY_TO_LOCK")
    quadrant_svg = _build_quadrant_svg(readiness_items)

    counts = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
    for f in result.findings:
        counts[f.severity] = counts.get(f.severity, 0) + 1

    findings_payload = []
    for f in result.findings:
        item = f.to_dict()
        item["timeline_svg"] = timelines.get(f.case_id, "")
        item["readiness_status"] = readiness_map.get(f.case_id, "REVIEW_RECOMMENDED")
        findings_payload.append(item)

    data_json = json.dumps(findings_payload, ensure_ascii=False).replace("</", "<\\/")
    checks_list = sorted({f.check_id for f in result.findings})
    tags_list = sorted({t for f in result.findings for t in f.uncertainty_tags})

    check_opts = "".join(f'<option value="{c}">{c}</option>' for c in checks_list)
    tag_opts = "".join(f'<option value="{html.escape(t)}">{html.escape(t)}</option>' for t in tags_list)

    doc = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SafetyLens — Pre-Lock ICSR Review Workbench</title>
<style>
  :root {{
    --bg: #0b1120; --surface: #111827; --surface2: #1e293b; --border: #273449;
    --text: #e2e8f0; --muted: #94a3b8; --accent: #38bdf8;
    --crit: #ef4444; --high: #f97316; --med: #facc15; --low: #22c55e;
  }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }}
  header {{ padding: 24px 32px; background: linear-gradient(135deg, #0f172a 0%, #172554 100%); border-bottom: 1px solid var(--border); }}
  header h1 {{ margin: 0 0 4px; font-size: 22px; letter-spacing: -0.02em; }}
  header p {{ margin: 0; color: var(--muted); font-size: 13px; }}
  main {{ max-width: 1180px; margin: 0 auto; padding: 24px 20px 60px; }}
  .kpis {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 18px; }}
  .kpi {{ background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }}
  .kpi .lbl {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }}
  .kpi .val {{ font-size: 22px; font-weight: 700; margin-top: 2px; }}
  .panel {{ background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; margin-bottom: 18px; }}
  .panel h2 {{ margin: 0 0 8px; font-size: 14px; color: #cbd5e1; }}
  .quad-svg {{ width: 100%; height: auto; display: block; }}
  .controls {{ display: flex; flex-wrap: wrap; gap: 10px; align-items: center; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; }}
  .controls input, .controls select {{ background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 7px 10px; font-size: 13px; }}
  .controls input {{ flex: 1; min-width: 200px; }}
  .chip {{ cursor: pointer; border: 1px solid var(--border); background: var(--bg); color: var(--muted); border-radius: 999px; padding: 5px 11px; font-size: 12px; font-weight: 600; }}
  .chip.active {{ background: var(--accent); color: #0b1120; border-color: var(--accent); }}
  .btn-export {{ margin-left: auto; background: #1d4ed8; color: #fff; border: none; border-radius: 6px; padding: 7px 13px; font-size: 12px; font-weight: 600; cursor: pointer; }}
  .btn-export:hover {{ background: #2563eb; }}
  .health-bar {{ background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; margin-bottom: 18px; font-size: 12px; color: var(--muted); display: flex; flex-wrap: wrap; gap: 14px; align-items: center; }}
  .card {{ background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; margin-bottom: 14px; border-left: 4px solid var(--muted); }}
  .card.CRITICAL {{ border-left-color: var(--crit); }}
  .card.HIGH {{ border-left-color: var(--high); }}
  .card.MEDIUM {{ border-left-color: var(--med); }}
  .card.LOW {{ border-left-color: var(--low); }}
  .card-head {{ display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }}
  .badge {{ display: inline-block; padding: 2px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; margin-right: 6px; }}
  .badge.CRITICAL {{ background: rgba(239,68,68,.18); color: #fca5a5; }}
  .badge.HIGH {{ background: rgba(249,115,22,.18); color: #fdba74; }}
  .badge.MEDIUM {{ background: rgba(250,204,21,.15); color: #fde047; }}
  .badge.LOW {{ background: rgba(34,197,94,.16); color: #86efac; }}
  .badge.HOLD_BEFORE_LOCK {{ background: rgba(239,68,68,.14); color: #fca5a5; border: 1px solid rgba(239,68,68,.35); }}
  .badge.REVIEW_RECOMMENDED {{ background: rgba(250,204,21,.12); color: #fde047; border: 1px solid rgba(250,204,21,.3); }}
  .score {{ font-size: 12px; color: var(--muted); font-weight: 600; }}
  .grid5 {{ display: grid; grid-template-columns: 190px 1fr; gap: 7px 14px; font-size: 13px; }}
  .grid5 .k {{ color: var(--muted); font-weight: 600; }}
  .quote-hl {{ color: #fef08a; background: rgba(250,204,21,.12); padding: 0 3px; border-radius: 3px; }}
  .tags {{ margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px; }}
  .tag {{ background: var(--surface2); border: 1px solid var(--border); color: #bae6fd; font-size: 11px; padding: 2px 8px; border-radius: 999px; }}
  .tag.rel {{ color: #d8b4fe; }}
  .timeline-box {{ margin-top: 12px; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 6px 10px; }}
  .timeline-svg {{ width: 100%; height: 74px; display: block; }}
  .actions {{ margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }}
  .act {{ border: 1px solid var(--border); background: var(--bg); color: var(--text); border-radius: 6px; padding: 5px 11px; font-size: 12px; cursor: pointer; font-weight: 600; }}
  .act.confirmed.selected {{ background: #166534; border-color: #22c55e; }}
  .act.dismissed.selected {{ background: #7f1d1d; border-color: #ef4444; }}
  .act.needs_followup.selected {{ background: #713f12; border-color: #facc15; }}
  .hash {{ margin-left: auto; font-family: monospace; font-size: 11px; color: var(--muted); }}
  .empty {{ text-align: center; padding: 40px; color: var(--muted); }}
</style>
</head>
<body>
<header>
  <h1>SafetyLens — Pre-Lock ICSR Review Workbench</h1>
  <p>Read-only human-in-the-loop quality review · Completeness × Consistency Gate · Five-part explainable findings</p>
</header>
<main>
  <section class="kpis">
    <div class="kpi"><div class="lbl">Cases Checked</div><div class="val">{result.cases_checked}</div></div>
    <div class="kpi"><div class="lbl">Hold Before Lock</div><div class="val" style="color:var(--crit)">{hold_n}</div></div>
    <div class="kpi"><div class="lbl">Review Recommended</div><div class="val" style="color:var(--med)">{rev_n}</div></div>
    <div class="kpi"><div class="lbl">Ready to Lock</div><div class="val" style="color:var(--low)">{ready_n}</div></div>
    <div class="kpi"><div class="lbl">Findings (C/H)</div><div class="val" style="color:var(--high)">{len(result.findings)} <span style="font-size:12px">({counts['CRITICAL']}/{counts['HIGH']})</span></div></div>
    <div class="kpi"><div class="lbl">Throughput</div><div class="val" style="color:var(--accent)">{result.ms_per_case:.2f} <span style="font-size:12px">ms/case</span></div></div>
  </section>

  <section class="panel">
    <h2>Completeness vs. Consistency Quadrant (Hover any point for case details)</h2>
    {quadrant_svg}
  </section>

  <section class="health-bar" id="healthBar">
    <span><strong>Reviewer Feedback Loop:</strong> Use Confirm / Dismiss / Needs Follow-Up below to track live rule precision locally.</span>
  </section>

  <section class="controls">
    <input type="search" id="searchBox" placeholder="Search case ID, quote, product, or review question..." />
    <select id="checkFilter"><option value="">All checks</option>{check_opts}</select>
    <select id="tagFilter"><option value="">All uncertainty tags</option>{tag_opts}</select>
    <button class="chip active" data-sev="ALL">All</button>
    <button class="chip" data-sev="CRITICAL">Critical</button>
    <button class="chip" data-sev="HIGH">High</button>
    <button class="chip" data-sev="MEDIUM">Medium</button>
    <button class="btn-export" id="exportBtn">Export Feedback JSONL</button>
  </section>

  <section id="list"></section>
</main>
<script>
const FINDINGS = {data_json};
const STORE_KEY = "safetylens_feedback_v1";
let feedback = JSON.parse(localStorage.getItem(STORE_KEY) || "{{}}");
let activeSev = "ALL";

function esc(s) {{
  return String(s || "").replace(/[&<>"']/g, m => ({{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}}[m]));
}}

function highlightEvidence(text) {{
  // Highlight quoted passages in evidence strings cleanly
  return esc(text).replace(/&quot;([^&]{{1,220}}?)&quot;/g, '<span class="quote-hl">&quot;$1&quot;</span>');
}}

function setDecision(hash, caseId, checkId, decision) {{
  feedback[hash] = {{
    timestamp: new Date().toISOString(),
    case_id: caseId,
    check_id: checkId,
    finding_hash: hash,
    decision,
    reviewer_note: ""
  }};
  localStorage.setItem(STORE_KEY, JSON.stringify(feedback));
  renderHealth();
  renderList();
}}

function renderHealth() {{
  const vals = Object.values(feedback);
  const bar = document.getElementById("healthBar");
  if (!vals.length) {{
    bar.innerHTML = '<span><strong>Reviewer Feedback Loop:</strong> 0 dispositions logged yet — click Confirm / Dismiss / Needs Follow-Up on any card.</span>';
    return;
  }}
  const conf = vals.filter(v => v.decision === "confirmed").length;
  const dism = vals.filter(v => v.decision === "dismissed").length;
  const fu = vals.filter(v => v.decision === "needs_followup").length;
  const dec = conf + dism;
  const prec = dec > 0 ? ((conf / dec) * 100).toFixed(0) + "%" : "n/a";
  bar.innerHTML = `<span><strong>Reviewer Feedback:</strong> ${{vals.length}} reviewed</span>` +
    `<span style="color:#86efac">Confirmed: ${{conf}}</span>` +
    `<span style="color:#fca5a5">Dismissed: ${{dism}}</span>` +
    `<span style="color:#fde047">Needs Follow-Up: ${{fu}}</span>` +
    `<span><strong>Observed Precision:</strong> ${{prec}}</span>`;
}}

function renderList() {{
  const q = document.getElementById("searchBox").value.trim().toLowerCase();
  const chk = document.getElementById("checkFilter").value;
  const tag = document.getElementById("tagFilter").value;
  const filtered = FINDINGS.filter(f => {{
    if (activeSev !== "ALL" && f.severity !== activeSev) return false;
    if (chk && f.check_id !== chk) return false;
    if (tag && !(f.uncertainty_tags || []).includes(tag)) return false;
    if (q) {{
      const hay = [f.case_id, f.check_id, f.what_was_found, f.why_flagged, f.where_evidence_is, f.what_remains_uncertain, f.what_needs_review].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }}
    return true;
  }});

  const host = document.getElementById("list");
  if (!filtered.length) {{
    host.innerHTML = '<div class="empty">No findings match the current filters.</div>';
    return;
  }}

  host.innerHTML = filtered.map(f => {{
    const cur = (feedback[f.finding_hash] || {{}}).decision || "";
    const tagsHtml = (f.uncertainty_tags || []).map(t => `<span class="tag">${{esc(t)}}</span>`).join("") +
      (f.related_case_ids || []).map(r => `<span class="tag rel">related: ${{esc(r)}}</span>`).join("");
    const tl = f.timeline_svg ? `<div class="timeline-box">${{f.timeline_svg}}</div>` : "";
    return `<article class="card ${{esc(f.severity)}}">
      <div class="card-head">
        <div>
          <span class="badge ${{esc(f.severity)}}">${{esc(f.severity)}}</span>
          <span class="badge ${{esc(f.readiness_status)}}">${{esc(f.readiness_status.replaceAll("_", " "))}}</span>
          <strong>${{esc(f.check_id)}} — Case ${{esc(f.case_id)}}</strong>
        </div>
        <span class="score">Risk Score: ${{f.risk_score}}/100</span>
      </div>
      <div class="grid5">
        <div class="k">1. What was found</div><div>${{esc(f.what_was_found)}}</div>
        <div class="k">2. Why flagged</div><div>${{esc(f.why_flagged)}}</div>
        <div class="k">3. Evidence</div><div>${{highlightEvidence(f.where_evidence_is)}}</div>
        <div class="k">4. Uncertain</div><div>${{esc(f.what_remains_uncertain)}}</div>
        <div class="k">5. Review question</div><div><strong>${{esc(f.what_needs_review)}}</strong></div>
      </div>
      ${{tagsHtml ? `<div class="tags">${{tagsHtml}}</div>` : ""}}
      ${{tl}}
      <div class="actions">
        <button class="act confirmed ${{cur==='confirmed'?'selected':''}}" onclick="setDecision('${{esc(f.finding_hash)}}','${{esc(f.case_id)}}','${{esc(f.check_id)}}','confirmed')">Confirm</button>
        <button class="act dismissed ${{cur==='dismissed'?'selected':''}}" onclick="setDecision('${{esc(f.finding_hash)}}','${{esc(f.case_id)}}','${{esc(f.check_id)}}','dismissed')">Dismiss</button>
        <button class="act needs_followup ${{cur==='needs_followup'?'selected':''}}" onclick="setDecision('${{esc(f.finding_hash)}}','${{esc(f.case_id)}}','${{esc(f.check_id)}}','needs_followup')">Needs Follow-Up</button>
        <span class="hash">#${{esc(f.finding_hash)}}</span>
      </div>
    </article>`;
  }}).join("");
}}

document.getElementById("searchBox").addEventListener("input", renderList);
document.getElementById("checkFilter").addEventListener("change", renderList);
document.getElementById("tagFilter").addEventListener("change", renderList);
document.querySelectorAll(".chip").forEach(btn => {{
  btn.addEventListener("click", () => {{
    document.querySelectorAll(".chip").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeSev = btn.dataset.sev;
    renderList();
  }});
}});
document.getElementById("exportBtn").addEventListener("click", () => {{
  const lines = Object.values(feedback).map(v => JSON.stringify(v)).join("\\n");
  const blob = new Blob([lines ? lines + "\\n" : ""], {{ type: "application/x-ndjson" }});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "reviewer_feedback.jsonl";
  a.click();
}});

renderHealth();
renderList();
</script>
</body>
</html>
"""
    path.write_text(doc, encoding="utf-8")
    return path
