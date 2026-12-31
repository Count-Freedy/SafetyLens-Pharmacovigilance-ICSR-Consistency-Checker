"""Security, hardening, FastAPI contract, and additional clinical edge-case tests."""

from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api.server import MAX_BODY_BYTES, app
from main import main as cli_main
from safetylens.config import load_config
from safetylens.e2b_loader import load_e2b_xml
from safetylens.engine import run_case
from safetylens.models import (
    CaseRecord,
    EventInfo,
    PatientInfo,
    ProductInfo,
    SourceDoc,
    load_labels,
)

client = TestClient(app)
CONFIG = load_config("config.toml")
LABELS = load_labels(CONFIG.paths.labels_file)

_VALID_MINIMAL_XML = """<?xml version="1.0" encoding="utf-8"?>
<ichicsr><safetyreport>
  <C.1.1>SEC-XML-01</C.1.1>
  <C.1.version>{version}</C.1.version>
  <C.1.4>20260314</C.1.4>
  <patient>
    <D.2.2a>{age}</D.2.2a>
    <D.5>2</D.5>
    <drug><G.k.1>1</G.k.1><G.k.2.2>Product X</G.k.2.2><G.k.4.r.1a>10</G.k.4.r.1a><G.k.4.r.1b>mg</G.k.4.r.1b></drug>
  </patient>
  <H.1>Mild rash.</H.1>
  <source_document><doc_id>D1</doc_id><page>{page}</page><text>Mild rash.</text></source_document>
</safetyreport></ichicsr>"""

_XXE_PAYLOAD = """<?xml version="1.0"?>
<!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
<ichicsr><safetyreport><C.1.1>&xxe;</C.1.1></safetyreport></ichicsr>"""

_BILLION_LAUGHS = """<?xml version="1.0"?>
<!DOCTYPE lolz [
  <!ENTITY lol "lol">
  <!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">
]>
<ichicsr><safetyreport><C.1.1>&lol2;</C.1.1></safetyreport></ichicsr>"""


# ---------------------------------------------------------------------------
# XML Security & Validation (safetylens/e2b_loader.py)
# ---------------------------------------------------------------------------

def test_e2b_rejects_xxe_external_entity(tmp_path: Path):
    p = tmp_path / "xxe.xml"
    p.write_text(_XXE_PAYLOAD, encoding="utf-8")
    with pytest.raises(ValueError, match="DOCTYPE|ENTITY|Unsafe"):
        load_e2b_xml(p)


def test_e2b_rejects_billion_laughs_entity_bomb(tmp_path: Path):
    p = tmp_path / "bomb.xml"
    p.write_text(_BILLION_LAUGHS, encoding="utf-8")
    with pytest.raises(ValueError, match="DOCTYPE|ENTITY|Unsafe"):
        load_e2b_xml(p)


def test_e2b_rejects_doctype_declaration(tmp_path: Path):
    p = tmp_path / "dtd.xml"
    p.write_text('<!DOCTYPE ichicsr SYSTEM "http://example.invalid/a.dtd"><ichicsr/>', encoding="utf-8")
    with pytest.raises(ValueError, match="DOCTYPE|ENTITY|Unsafe"):
        load_e2b_xml(p)


def test_e2b_rejects_malformed_xml(tmp_path: Path):
    p = tmp_path / "broken.xml"
    p.write_text("<ichicsr><safetyreport><unclosed></ichicsr>", encoding="utf-8")
    with pytest.raises(ValueError, match="Malformed XML"):
        load_e2b_xml(p)


def test_e2b_rejects_non_numeric_age(tmp_path: Path):
    p = tmp_path / "bad_age.xml"
    p.write_text(_VALID_MINIMAL_XML.format(version="1", age="forty-eight", page="1"), encoding="utf-8")
    with pytest.raises(ValueError, match="D.2.2a"):
        load_e2b_xml(p)


def test_e2b_rejects_out_of_range_age(tmp_path: Path):
    p = tmp_path / "range_age.xml"
    p.write_text(_VALID_MINIMAL_XML.format(version="1", age="250", page="1"), encoding="utf-8")
    with pytest.raises(ValueError, match="Out-of-range"):
        load_e2b_xml(p)


def test_e2b_rejects_non_numeric_page(tmp_path: Path):
    p = tmp_path / "bad_page.xml"
    p.write_text(_VALID_MINIMAL_XML.format(version="1", age="40", page="abc"), encoding="utf-8")
    with pytest.raises(ValueError, match="page"):
        load_e2b_xml(p)


def test_e2b_rejects_invalid_version(tmp_path: Path):
    p = tmp_path / "bad_ver.xml"
    p.write_text(_VALID_MINIMAL_XML.format(version="0", age="40", page="1"), encoding="utf-8")
    with pytest.raises(ValueError, match="C.1.version"):
        load_e2b_xml(p)


def test_e2b_rejects_missing_suspect_drug(tmp_path: Path):
    p = tmp_path / "no_drug.xml"
    p.write_text("<ichicsr><safetyreport><C.1.1>X1</C.1.1><patient/></safetyreport></ichicsr>", encoding="utf-8")
    with pytest.raises(ValueError, match="No suspect <drug>"):
        load_e2b_xml(p)


# ---------------------------------------------------------------------------
# FastAPI Production Hardening (api/server.py)
# ---------------------------------------------------------------------------

def test_health_endpoint_v1():
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body == {
        "status": "ok",
        "version": "1.0.0",
        "rules_loaded": 15,
        "mode": "deterministic_offline",
    }


def test_ready_endpoint_v1():
    res = client.get("/api/ready")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["version"] == "1.0.0"
    assert body["rules_loaded"] == 15
    assert body["config_loaded"] is True


def test_security_headers_present():
    res = client.get("/api/health")
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert res.headers["referrer-policy"] == "strict-origin-when-cross-origin"


def test_cors_blocks_untrusted_origin_and_avoids_wildcard_creds():
    res = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert res.headers.get("access-control-allow-origin") is None
    assert res.headers.get("access-control-allow-credentials") != "true"

    ok = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_payload_too_large_returns_413_json():
    oversized = "A" * (MAX_BODY_BYTES + 1024)
    res = client.post("/api/analyze-text", json={"filename": "big.json", "content": oversized})
    assert res.status_code == 413
    body = res.json()
    assert body["error"] == "payload_too_large"
    assert "detail" in body


def test_malformed_json_returns_400_schema():
    res = client.post(
        "/api/analyze-text",
        content="{not valid json",
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 400
    body = res.json()
    assert body["error"] == "invalid_json"
    assert "detail" in body


def test_xxe_rejected_on_analyze_text_and_upload():
    r1 = client.post("/api/analyze-text", json={"filename": "xxe.xml", "content": _XXE_PAYLOAD})
    assert r1.status_code == 400
    assert r1.json()["error"] == "bad_request"
    assert "Traceback" not in r1.text

    r2 = client.post(
        "/api/analyze",
        files={"file": ("bomb.xml", io.BytesIO(_BILLION_LAUGHS.encode("utf-8")), "application/xml")},
    )
    assert r2.status_code == 400
    assert r2.json()["error"] == "bad_request"


def test_unsupported_extension_returns_400():
    res = client.post(
        "/api/analyze",
        files={"file": ("notes.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert res.status_code == 400
    assert res.json()["error"] == "bad_request"


def test_missing_case_returns_404_schema():
    res = client.get("/api/cases/DOES-NOT-EXIST-999")
    assert res.status_code == 404
    assert res.json()["error"] == "not_found"


def test_feedback_validation_rejects_bad_decision():
    res = client.post(
        "/api/feedback",
        json={"case_id": "ICSR-101", "check_id": "C1", "finding_hash": "abc123", "decision": "maybe"},
    )
    assert res.status_code == 422
    assert res.json()["error"] == "validation_error"


# ---------------------------------------------------------------------------
# Additional Clinical Edge Cases & CLI Entry Point
# ---------------------------------------------------------------------------

def test_edge_multidrug_narrative_separation():
    case = CaseRecord(
        case_id="EDGE-MULTIDRUG",
        version=1,
        jurisdiction="EU",
        assessment_date="2026-06-15",
        patient=PatientInfo(age=55, sex="male"),
        suspect_product=ProductInfo(
            name="Product A",
            strength="10 mg",
            dose_per_intake="10 mg",
            frequency_text="once daily",
            daily_dose="10 mg",
            indication="hypertension",
            start_date="2026-05-01",
        ),
        concomitant_products=("Product Z",),
        events=(
            EventInfo(
                coded_term="Dizziness",
                onset_date="2026-05-10",
                seriousness_hospitalisation=False,
                outcome="recovered",
            ),
        ),
        narrative="Patient took Product A 10 mg once daily alongside Product Z 200 mg twice daily.",
        source_documents=(),
        follow_ups=(),
    )
    res = run_case(case, CONFIG, LABELS)
    assert not [f for f in res.findings if f.check_id == "C1"]


def test_edge_boundary_same_day_onset_and_start():
    case = CaseRecord(
        case_id="EDGE-SAMEDAY",
        version=1,
        jurisdiction="EU",
        assessment_date="2026-06-15",
        patient=PatientInfo(age=41, sex="female"),
        suspect_product=ProductInfo(
            name="Product Q",
            strength="20 mg",
            dose_per_intake="20 mg",
            frequency_text="once daily",
            daily_dose="20 mg",
            indication="migraine",
            start_date="2026-05-10",
            end_date="2026-05-10",
        ),
        concomitant_products=(),
        events=(
            EventInfo(
                coded_term="Nausea",
                onset_date="2026-05-10",
                seriousness_hospitalisation=False,
                outcome="recovered",
            ),
        ),
        narrative="Onset of nausea on 2026-05-10 after Product Q 20 mg once daily started 2026-05-10.",
        source_documents=(),
        follow_ups=(),
    )
    res = run_case(case, CONFIG, LABELS)
    assert not [f for f in res.findings if f.check_id == "C2"]


def test_edge_uppercase_double_space_negation_c5():
    case = CaseRecord(
        case_id="EDGE-NEG-WS",
        version=1,
        jurisdiction="EU",
        assessment_date="2026-06-15",
        patient=PatientInfo(age=38, sex="female"),
        suspect_product=ProductInfo(
            name="Product R",
            strength="5 mg",
            dose_per_intake="5 mg",
            frequency_text="once daily",
            daily_dose="5 mg",
            indication="rash",
            start_date="2026-05-01",
        ),
        concomitant_products=(),
        events=(
            EventInfo(
                coded_term="Rash",
                onset_date="2026-05-04",
                seriousness_hospitalisation=False,
                outcome="recovered",
            ),
        ),
        narrative="NO  HOSPITALISATION  WAS  REQUIRED  FOR  THIS  EVENT.",
        source_documents=(
            SourceDoc(
                doc_id="D-WS",
                doc_type="clinic note",
                date="2026-05-05",
                page=1,
                text="PATIENT  HAD  NO  INPATIENT  ADMISSION.",
            ),
        ),
        follow_ups=(),
    )
    res = run_case(case, CONFIG, LABELS)
    assert not [f for f in res.findings if f.check_id == "C5"]


def test_cli_readiness_and_strict_exit_codes():
    assert cli_main(["readiness"]) == 0
    assert cli_main(["readiness", "--strict"]) == 2
