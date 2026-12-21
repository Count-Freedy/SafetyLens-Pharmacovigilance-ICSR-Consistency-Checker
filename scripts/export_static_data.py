"""Export static JSON/CSV snapshots so the React + Three.js 3D Studio runs on GitHub Pages."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from api import server  # noqa: E402
from safetylens.config import load_config  # noqa: E402
from safetylens.engine import run_batch  # noqa: E402
from safetylens.models import load_cases_from_dir, load_labels  # noqa: E402
from safetylens.reporting import findings_to_dataframe  # noqa: E402


def _write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def main() -> None:
    out_dir = ROOT / "frontend" / "public" / "data"
    cases_dir = out_dir / "cases"
    out_dir.mkdir(parents=True, exist_ok=True)
    cases_dir.mkdir(parents=True, exist_ok=True)

    overview = server.get_overview()
    findings = server.get_findings(severity=None, check_id=None, status=None, tag=None, q=None)
    cases = server.get_cases()
    sample_xml = server.get_sample_xml()
    sample_clean = server.get_sample_clean()
    stress = server.get_stress_test()

    _write_json(out_dir / "overview.json", overview)
    _write_json(out_dir / "findings.json", findings)
    _write_json(out_dir / "cases.json", cases)
    _write_json(out_dir / "sample-xml.json", sample_xml)
    _write_json(out_dir / "sample-clean.json", sample_clean)
    _write_json(out_dir / "stress.json", stress)

    # Precomputed analyzer results for sample/preset demos
    _write_json(
        out_dir / "sample-xml-result.json",
        server._analyze_temp_file(sample_xml["filename"], sample_xml["content"].encode("utf-8")),
    )
    _write_json(
        out_dir / "sample-clean-result.json",
        server._analyze_temp_file(sample_clean["filename"], sample_clean["content"].encode("utf-8")),
    )

    for item in cases["cases"]:
        cid = item["case_id"]
        _write_json(cases_dir / f"{cid}.json", server.get_case_detail(cid))

    # Export downloadable JSON & CSV snapshots
    config = load_config(ROOT / "config.toml")
    all_cases = load_cases_from_dir(config.paths.cases_dir)
    labels = load_labels(config.paths.labels_file)
    result = run_batch(all_cases, config, labels)
    _write_json(
        out_dir / "safetylens_findings.json",
        {
            "cases_checked": result.cases_checked,
            "findings_count": len(result.findings),
            "findings": [f.to_dict() for f in result.findings],
        },
    )
    (out_dir / "safetylens_findings.csv").write_text(
        findings_to_dataframe(result.findings).to_csv(index=False),
        encoding="utf-8",
    )
    print(f"Exported static Studio data to {out_dir}")


if __name__ == "__main__":
    main()
