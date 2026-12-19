# Tech Stack

SafetyLens intentionally favors a **minimal, auditable, zero-API-key Python stack** suited to regulated pharmacovigilance workflows where determinism, reproducibility, and transparency matter more than model complexity.

| Layer | Choice | Why It Is Used |
| :--- | :--- | :--- |
| **Language & Runtime** | Python 3.11+ (tested on 3.13) | Native `tomllib`, typed `dataclasses`, `decimal.Decimal`, `pathlib`, `hashlib` |
| **Configuration** | TOML (`config.toml` + `tomllib`) | Human-readable, diff-friendly, zero extra dependency; separates lexicons and thresholds from code |
| **Domain Modeling** | Standard-library `dataclasses` (frozen findings) | Explicit schemas with zero magic and guaranteed immutability of emitted findings |
| **Text & Unit Parsing** | `re`, `decimal.Decimal`, `difflib` | Exact decimal math prevents binary float drift (`0.1 + 0.2`), explicit regex rules keep false positives explainable, and Unicode normalization handles `µg`/`μg`/`mcg` |
| **Tabular Analytics & Export** | `pandas` | Batch summary tables, CSV export, and per-check evaluation matrices |
| **Testing** | `pytest` | Clean-baseline zero-finding assertions, parser unit tests, edge-case coverage, and regression checks |
| **Interactive Reports** | Self-contained HTML/CSS/JS report (zero CDN/server) | Opens locally in any browser; works with side-by-side filtering, severity badges, and feedback export |
| **Full-Stack Studio** | FastAPI + Uvicorn + React 19 + TypeScript + Vite + Tailwind CSS + Three.js | REST API over the deterministic engine plus an interactive 3D WebGL risk universe, side-by-side evidence drawer, live E2B(R3) XML analyzer, and server-persisted HITL feedback |
| **Optional UI** | `streamlit` | Optional standalone Python workbench (`app.py`) |
| **CI Automation** | GitHub Actions | Runs `pytest` and the evaluation regression check on every push and pull request |

## Deliberate Non-Dependencies

- **No mandatory LLM API or network access:** Core consistency checks must remain deterministic, reproducible, PHI-safe, and free of hallucinations. An optional explainer interface exists strictly as a disabled-by-default extension seam.
- **No heavy NLP runtime required for core checks:** A lightweight ConText-style negation/temporality scope detector (inspired by Harkema et al., 2009) covers core scope rules transparently without multi-hundred-megabyte model downloads.
- **No external database:** Append-only JSONL keeps reviewer feedback auditable, git-friendly, and inspectable during prototyping.

## Extension Path for Production

| Prototype Component | Production Equivalent |
| :--- | :--- |
| JSON case snapshots | Read-only ICH E2B(R3) XML / safety-database replica stream |
| Config synonym lexicons | Governed MedDRA / WHODrug / UCUM terminology services |
| `difflib` fuzzy matching | Blocking + vector / Jaro-Winkler / Fellegi-Sunter duplicate linkage |
| Rule-based concept extraction | Hybrid rules + validated clinical NLP / OCR confidence scores (with human-in-the-loop) |
| JSONL feedback store | Validated, access-controlled audit table with 21 CFR Part 11 / Annex 11 controls |
