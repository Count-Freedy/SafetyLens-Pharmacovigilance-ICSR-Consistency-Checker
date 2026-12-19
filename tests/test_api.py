"""Integration tests for the FastAPI REST server."""

from pathlib import Path

from fastapi.testclient import TestClient

from api.server import app

client = TestClient(app)


def test_overview_and_cases_endpoints():
    ov = client.get("/api/overview")
    assert ov.status_code == 200
    data = ov.json()
    assert data["cases_checked"] == 25
    assert data["status_counts"]["HOLD_BEFORE_LOCK"] >= 1
    assert len(data["links"]) >= 2

    cs = client.get("/api/cases/ICSR-103")
    assert cs.status_code == 200
    assert cs.json()["readiness"]["status"] == "HOLD_BEFORE_LOCK"


def test_findings_filtering_and_exports():
    res = client.get("/api/findings?severity=CRITICAL")
    assert res.status_code == 200
    items = res.json()["findings"]
    assert items and all(f["severity"] == "CRITICAL" for f in items)

    assert client.get("/api/export/json").status_code == 200
    assert client.get("/api/export/csv").status_code == 200


def test_live_e2b_xml_analyze_endpoint():
    xml_text = Path("data/e2b_samples/sample_e2b_r3_icsr.xml").read_text(encoding="utf-8")
    res = client.post("/api/analyze-text", json={"filename": "sample.xml", "content": xml_text})
    assert res.status_code == 200
    body = res.json()
    assert body["readiness"]["status"] == "HOLD_BEFORE_LOCK"
    assert {"C1", "C4", "C5", "C6", "C11"}.issubset({f["check_id"] for f in body["findings"]})


def test_stress_endpoint():
    res = client.get("/api/stress")
    assert res.status_code == 200
    body = res.json()
    assert len(body["channels"]) == 5
    assert body["low_prevalence"]["total"] == 100
