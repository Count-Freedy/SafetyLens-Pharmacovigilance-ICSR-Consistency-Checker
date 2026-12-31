"""FastAPI REST server powering the SafetyLens full-stack review workbench."""

from __future__ import annotations

import json
import logging
import os
import tempfile
import time
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from safetylens.checks import BATCH_CHECKS, SINGLE_CASE_CHECKS
from safetylens.config import load_config
from safetylens.e2b_loader import load_case_any
from safetylens.engine import run_batch, run_case
from safetylens.evaluation import evaluate_manifest
from safetylens.feedback import compute_rule_health, load_feedback, record_feedback
from safetylens.models import CaseRecord, LabelRef, load_cases_from_dir, load_labels
from safetylens.readiness import compute_readiness
from safetylens.reporting import findings_to_dataframe
from safetylens.stress_test import run_stress_tests

APP_VERSION = "1.0.0"
CONFIG_PATH = Path("config.toml")
FRONTEND_DIST = Path("frontend/dist")
MAX_BODY_BYTES = 2 * 1024 * 1024  # 2 MB cap
DEFAULT_ORIGINS = "http://127.0.0.1:8000,http://localhost:8000,http://localhost:5173"

logger = logging.getLogger("safetylens.api")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)


def _allowed_origins() -> list[str]:
    raw = os.getenv("SAFETYLENS_ALLOWED_ORIGINS", DEFAULT_ORIGINS)
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    return origins or ["http://127.0.0.1:8000", "http://localhost:8000"]


app = FastAPI(
    title="SafetyLens API",
    version=APP_VERSION,
    description="Read-only, offline-first pre-lock ICSR consistency review engine API.",
)

_origins = _allowed_origins()
_allow_creds = "*" not in _origins and bool(os.getenv("SAFETYLENS_ALLOWED_ORIGINS"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=_allow_creds,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


def _error_json(status_code: int, error: str, detail: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": error, "detail": detail})


@app.middleware("http")
async def security_size_and_logging_middleware(request: Request, call_next):
    started = time.perf_counter()

    # Check Content-Length header first
    cl_header = request.headers.get("content-length")
    if cl_header is not None:
        try:
            if int(cl_header) > MAX_BODY_BYTES:
                return _error_json(
                    413,
                    "payload_too_large",
                    f"Request body exceeds the {MAX_BODY_BYTES // (1024 * 1024)} MB safety limit.",
                )
        except ValueError:
            return _error_json(400, "invalid_content_length", "Invalid Content-Length header.")

    # Check streamed body size for POST/PUT/PATCH requests
    if request.method in {"POST", "PUT", "PATCH"}:
        body = await request.body()
        if len(body) > MAX_BODY_BYTES:
            return _error_json(
                413,
                "payload_too_large",
                f"Request body exceeds the {MAX_BODY_BYTES // (1024 * 1024)} MB safety limit.",
            )

    response = await call_next(request)

    # Security headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    # Structured JSON request logging (never logs raw case payloads or XML bodies)
    latency_ms = round((time.perf_counter() - started) * 1000, 2)
    logger.info(
        json.dumps(
            {
                "event": "http_request",
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "latency_ms": latency_ms,
            }
        )
    )
    return response


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
    code_map = {
        400: "bad_request",
        404: "not_found",
        413: "payload_too_large",
        422: "unprocessable_entity",
    }
    return _error_json(exc.status_code, code_map.get(exc.status_code, "http_error"), detail)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    errs = exc.errors()
    is_json_decode = any(e.get("type") == "json_invalid" for e in errs)
    if is_json_decode:
        return _error_json(400, "invalid_json", "Request body contains malformed JSON.")
    first = errs[0] if errs else {}
    msg = first.get("msg", "Invalid request payload.")
    return _error_json(422, "validation_error", str(msg))


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception):
    return _error_json(500, "internal_error", "An unexpected server error occurred.")


class FeedbackPayload(BaseModel):
    case_id: str
    check_id: str
    finding_hash: str
    decision: str = Field(pattern="^(confirmed|dismissed|needs_followup)$")
    reviewer_note: str = ""


class AnalyzeTextPayload(BaseModel):
    filename: str = "uploaded_case.json"
    content: str


def _load_state():
    config = load_config(CONFIG_PATH)
    cases = load_cases_from_dir(config.paths.cases_dir)
    labels = load_labels(config.paths.labels_file)
    result = run_batch(cases, config, labels)
    readiness = compute_readiness(cases, result.findings, config)
    fb_records = load_feedback(config.paths.feedback_file)
    latest_fb = {r.finding_hash: asdict(r) for r in fb_records}
    return config, cases, labels, result, readiness, fb_records, latest_fb


def _timeline_points(case: CaseRecord, labels: tuple[LabelRef, ...]) -> list[dict[str, str]]:
    pts: list[dict[str, str]] = []

    def add(raw: str | None, label: str, kind: str) -> None:
        if raw and len(raw) >= 10:
            pts.append({"date": raw[:10], "label": label, "kind": kind})

    add(case.suspect_product.start_date, "Tx Start", "start")
    add(case.suspect_product.end_date, "Tx Stop", "stop")
    if case.events:
        add(case.events[0].onset_date, "Event Onset", "onset")
        add(case.events[0].end_date, "Event End", "end")
        lv = case.events[0].label_version
        if lv:
            for lbl in labels:
                if (
                    lbl.product.lower() == case.suspect_product.name.strip().lower()
                    and lbl.jurisdiction.lower() == case.jurisdiction.strip().lower()
                    and lbl.version.lower() == lv.lower()
                ):
                    add(lbl.effective_from, f"Label {lbl.version} eff.", "label")
                    break
    add(case.assessment_date, "Assessed", "assessed")
    pts.sort(key=lambda x: x["date"])
    return pts


@app.get("/api/health")
def get_health() -> dict[str, Any]:
    rules_total = len(SINGLE_CASE_CHECKS) + len(BATCH_CHECKS)
    return {
        "status": "ok",
        "version": APP_VERSION,
        "rules_loaded": rules_total,
        "mode": "deterministic_offline",
    }


@app.get("/api/ready")
def get_ready() -> dict[str, Any]:
    config = load_config(CONFIG_PATH)
    rules_total = len(SINGLE_CASE_CHECKS) + len(BATCH_CHECKS)
    if not config.paths.labels_file.exists() or rules_total == 0:
        raise HTTPException(status_code=503, detail="SafetyLens configuration or rules unavailable.")
    return {
        "status": "ok",
        "version": APP_VERSION,
        "rules_loaded": rules_total,
        "config_loaded": True,
        "mode": "deterministic_offline",
    }


@app.get("/api/overview")
def get_overview() -> dict[str, Any]:
    config, cases, labels, result, readiness, fb_records, _ = _load_state()
    eval_report = evaluate_manifest(config, latency_runs=10)
    sev_counts = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
    check_counts: dict[str, int] = {}
    for f in result.findings:
        sev_counts[f.severity] = sev_counts.get(f.severity, 0) + 1
        check_counts[f.check_id] = check_counts.get(f.check_id, 0) + 1

    status_counts = {"HOLD_BEFORE_LOCK": 0, "REVIEW_RECOMMENDED": 0, "READY_TO_LOCK": 0}
    for r in readiness:
        status_counts[r.status] = status_counts.get(r.status, 0) + 1

    edge_set: set[tuple[str, str, str]] = set()
    for f in result.findings:
        for rel in f.related_case_ids:
            a, b = sorted([f.case_id, rel])
            edge_set.add((a, b, f.check_id))

    health_df = compute_rule_health(fb_records, config)
    return {
        "version": app.version,
        "cases_checked": result.cases_checked,
        "findings_count": len(result.findings),
        "severity_counts": sev_counts,
        "status_counts": status_counts,
        "check_counts": [{"check_id": k, "count": v} for k, v in sorted(check_counts.items())],
        "ms_per_case": round(eval_report.avg_ms_per_case, 3),
        "p95_ms_per_case": round(eval_report.p95_ms_per_case, 3),
        "clean_fpr": round(eval_report.clean_fpr, 4),
        "micro_f1": round(eval_report.micro_f1, 4),
        "micro_f2": round(eval_report.micro_f2, 4),
        "micro_precision": round(eval_report.micro_precision, 4),
        "micro_recall": round(eval_report.micro_recall, 4),
        "feedback_count": len({r.finding_hash for r in fb_records}),
        "noisy_rules": int((health_df["health_status"] == "NOISY_REVIEW_THRESHOLD").sum()) if not health_df.empty else 0,
        "readiness": [asdict(r) for r in readiness],
        "links": [{"source": a, "target": b, "check_id": cid} for a, b, cid in sorted(edge_set)],
        "evaluation_checks": eval_report.metrics_df.to_dict(orient="records"),
    }


@app.get("/api/findings")
def get_findings(
    severity: str | None = Query(None),
    check_id: str | None = Query(None),
    status: str | None = Query(None),
    tag: str | None = Query(None),
    q: str | None = Query(None),
) -> dict[str, Any]:
    _, cases, labels, result, readiness, _, latest_fb = _load_state()
    case_map = {c.case_id: c for c in cases}
    ready_map = {r.case_id: r.status for r in readiness}

    items = []
    q_low = q.strip().lower() if q else ""
    for f in result.findings:
        r_status = ready_map.get(f.case_id, "REVIEW_RECOMMENDED")
        if severity and f.severity != severity.upper():
            continue
        if check_id and f.check_id != check_id.upper():
            continue
        if status and r_status != status.upper():
            continue
        if tag and tag not in f.uncertainty_tags:
            continue
        if q_low:
            hay = " ".join(
                [
                    f.case_id,
                    f.check_id,
                    f.what_was_found,
                    f.why_flagged,
                    f.where_evidence_is,
                    f.what_remains_uncertain,
                    f.what_needs_review,
                ]
            ).lower()
            if q_low not in hay:
                continue
        row = f.to_dict()
        row["readiness_status"] = r_status
        row["feedback"] = latest_fb.get(f.finding_hash)
        c = case_map.get(f.case_id)
        row["timeline"] = _timeline_points(c, labels) if c else []
        items.append(row)

    return {"count": len(items), "findings": items}


@app.get("/api/cases")
def get_cases() -> dict[str, Any]:
    _, cases, _, result, readiness, _, _ = _load_state()
    r_map = {r.case_id: asdict(r) for r in readiness}
    items = []
    for c in cases:
        rd = r_map.get(c.case_id, {})
        items.append(
            {
                "case_id": c.case_id,
                "version": c.version,
                "jurisdiction": c.jurisdiction,
                "product": c.suspect_product.name.strip(),
                "event": c.events[0].coded_term if c.events else "",
                "age": c.patient.age,
                "sex": c.patient.sex,
                "assessment_date": c.assessment_date,
                "readiness": rd,
            }
        )
    return {"cases": items, "ms_per_case": round(result.ms_per_case, 3)}


@app.get("/api/cases/{case_id}")
def get_case_detail(case_id: str) -> dict[str, Any]:
    _, cases, labels, result, readiness, _, latest_fb = _load_state()
    case = next((c for c in cases if c.case_id == case_id), None)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")
    rd = next((asdict(r) for r in readiness if r.case_id == case_id), {})
    findings = []
    for f in result.findings:
        if f.case_id == case_id:
            d = f.to_dict()
            d["feedback"] = latest_fb.get(f.finding_hash)
            findings.append(d)
    return {
        "case": asdict(case),
        "readiness": rd,
        "timeline": _timeline_points(case, labels),
        "findings": findings,
    }


@app.get("/api/sample-xml")
def get_sample_xml() -> dict[str, str]:
    xml_path = Path("data/e2b_samples/sample_e2b_r3_icsr.xml")
    if not xml_path.exists():
        raise HTTPException(status_code=404, detail="Sample XML not found")
    return {"filename": xml_path.name, "content": xml_path.read_text(encoding="utf-8")}


@app.get("/api/sample-clean")
def get_sample_clean() -> dict[str, str]:
    json_path = Path("data/cases/clean_01.json")
    if not json_path.exists():
        raise HTTPException(status_code=404, detail="Sample clean JSON not found")
    return {"filename": json_path.name, "content": json_path.read_text(encoding="utf-8")}


def _analyze_temp_file(filename: str, content_bytes: bytes) -> dict[str, Any]:
    if len(content_bytes) > MAX_BODY_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Uploaded file exceeds the {MAX_BODY_BYTES // (1024 * 1024)} MB safety limit.",
        )
    safe_name = Path(filename).name
    suffix = Path(safe_name).suffix.lower() or ".json"
    if suffix not in {".json", ".xml"}:
        raise HTTPException(status_code=400, detail="Only .json and .xml files are supported")

    config = load_config(CONFIG_PATH)
    labels = load_labels(config.paths.labels_file)
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(content_bytes)
            tmp_path = Path(tmp.name)
        try:
            case = load_case_any(tmp_path)
        finally:
            tmp_path.unlink(missing_ok=True)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid {suffix[1:].upper()} input: {exc}") from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to parse {safe_name} ({type(exc).__name__}).") from exc

    result = run_case(case, config, labels)
    rd = compute_readiness([case], result.findings, config)[0]
    return {
        "case": asdict(case),
        "readiness": asdict(rd),
        "timeline": _timeline_points(case, labels),
        "elapsed_ms": round(result.elapsed_ms, 3),
        "findings": [f.to_dict() for f in result.findings],
    }


@app.post("/api/analyze-text")
def analyze_text(payload: AnalyzeTextPayload) -> dict[str, Any]:
    return _analyze_temp_file(payload.filename, payload.content.encode("utf-8"))


@app.post("/api/analyze")
async def analyze_upload(file: UploadFile = File(...)) -> dict[str, Any]:
    data = await file.read()
    return _analyze_temp_file(file.filename or "upload.json", data)


@app.get("/api/feedback")
def get_feedback_and_health() -> dict[str, Any]:
    config = load_config(CONFIG_PATH)
    records = load_feedback(config.paths.feedback_file)
    health_df = compute_rule_health(records, config)
    return {
        "total_events": len(records),
        "records": [asdict(r) for r in reversed(records[-100:])],
        "rule_health": health_df.to_dict(orient="records"),
    }


@app.post("/api/feedback")
def post_feedback(payload: FeedbackPayload) -> dict[str, Any]:
    config = load_config(CONFIG_PATH)
    rec = record_feedback(
        feedback_path=config.paths.feedback_file,
        case_id=payload.case_id,
        check_id=payload.check_id,
        finding_hash=payload.finding_hash,
        decision=payload.decision,
        reviewer_note=payload.reviewer_note,
    )
    records = load_feedback(config.paths.feedback_file)
    health_df = compute_rule_health(records, config)
    return {
        "record": asdict(rec),
        "rule_health": health_df.to_dict(orient="records"),
    }


@app.get("/api/stress")
def get_stress_test() -> dict[str, Any]:
    config = load_config(CONFIG_PATH)
    report = run_stress_tests(config)
    return {
        "channels": report.channels_df.to_dict(orient="records"),
        "low_prevalence": {
            "total": report.low_prev_total,
            "positive_cases": report.low_prev_positive_cases,
            "flagged_cases": report.low_prev_flagged_cases,
            "tp": report.low_prev_tp_cases,
            "fp": report.low_prev_fp_cases,
            "fn": report.low_prev_fn_cases,
            "precision": report.low_prev_precision,
            "recall": report.low_prev_recall,
            "fpr": report.low_prev_fpr,
        },
        "missed_examples": report.missed_examples,
    }


@app.get("/api/export/json")
def export_json() -> Response:
    _, _, _, result, _, _, _ = _load_state()
    payload = {
        "cases_checked": result.cases_checked,
        "findings_count": len(result.findings),
        "findings": [f.to_dict() for f in result.findings],
    }
    return JSONResponse(
        content=payload,
        headers={"Content-Disposition": 'attachment; filename="safetylens_findings.json"'},
    )


@app.get("/api/export/csv")
def export_csv() -> Response:
    _, _, _, result, _, _, _ = _load_state()
    csv_text = findings_to_dataframe(result.findings).to_csv(index=False)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="safetylens_findings.csv"'},
    )


# Serve production React build when present
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        target = FRONTEND_DIST / full_path
        if full_path and target.is_file():
            return FileResponse(target)
        return FileResponse(FRONTEND_DIST / "index.html")
