# Tech Stack

SafetyLens intentionally favors a **minimal, auditable, zero-API-key stack** suited to pharmacovigilance workflows where determinism, reproducibility, and transparency matter more than model complexity.

| Layer | Exact Dependency / Tool | Why It Is Used |
| :--- | :--- | :--- |
| **Core Language & Runtime** | Python 3.11+ (tested on 3.13) | Native `tomllib`, typed `dataclasses`, `decimal.Decimal`, `pathlib`, `hashlib` |
| **Configuration** | TOML (`config.toml` + `tomllib`) | Human-readable, diff-friendly, zero extra dependency; keeps lexicons and thresholds out of code |
| **Domain Modeling** | Standard-library `dataclasses` (frozen findings) | Explicit schemas and guaranteed immutability of emitted findings |
| **Parsing & Matching** | `re`, `decimal.Decimal`, `difflib` | Exact decimal math avoids binary float drift (`0.1 + 0.2`); explicit regexes and Unicode normalization handle `µg`/`μg`/`mcg` |
| **Tabular Analytics & Export** | `pandas` (`>=2.0`) | Batch summary tables, CSV export, and per-check evaluation matrices |
| **REST Backend** | `fastapi` (`>=0.115`), `uvicorn` (`>=0.30`), `pydantic`, `python-multipart` | Serves hardened `/api/*` endpoints (CORS allowlist, `2 MB` cap, security headers, `/api/health`, `/api/ready`, JSON request logging) and compiled `frontend/dist` SPA from one process |
| **XML Security** | `defusedxml` (`>=0.7.1`) | Safe ICH E2B(R3) XML parsing paired with explicit `<!DOCTYPE` / `<!ENTITY` rejection against XXE and entity-expansion bombs |
| **Testing** | `pytest` (`>=7.0`), `httpx` (`>=0.27`) | Clean-baseline zero-finding assertions, parser unit tests, hold-outs, stress tests, and FastAPI integration tests |
| **Frontend Framework** | React 19, TypeScript 5.7, Vite 6 | Strict type safety, lazy-loaded hash routes, and `manualChunks` code splitting |
| **Styling & Design System** | Tailwind CSS v4 (`@tailwindcss/vite`) | Custom CSS variable tokens for **Obsidian Pro** (`#09090B` + `#F97316`) & **Editorial Ivory** (`#F8F6F1` + `#C2410C`), `color-scheme` sync |
| **3D Visualizations & Icons** | Three.js (`0.172`), `gsap`, `@gsap/react`, `lenis`, custom SVG/CSS charts, `lucide-react` | `RiskUniverse3D`, `EvalMetrics3D`, `MiniRiskBeacon3D`, `OverviewStoryCanvas` scroll choreography, radial rings, timelines, and bespoke **Aperture Shield** SVG mark *(no Recharts)* |
| **2D Physics Background** | Native HTML5 `<canvas>` (`InteractiveDotGrid.tsx`) | Cursor-repelling anchored dot field with spring decay and `prefers-reduced-motion` fallback |
| **Standalone HTML Report** | Self-contained HTML/CSS/JS (`safetylens/html_report.py`) | Opens offline in any browser with zero CDN or server |
| **Optional Python UI** | `streamlit` (commented optional extra) | Quick Python-only workbench (`app.py`) |
| **Packaging & Containerization** | `pyproject.toml` (`setuptools`, `[project.scripts]`), multi-stage `Dockerfile`, `docker-compose.yml` | Editable/pip CLI install (`safetylens`) and non-root Node 22 → Python 3.12-slim self-hosted image with `/api/health` probe |
| **CI & Static Hosting** | GitHub Actions (`ci.yml`, `pages.yml`) | Runs `pytest`, eval regression check, Node 22 build, and static GitHub Pages snapshot publishing |

## Version Status

All `v1.0.0` runtime packages (`defusedxml`, `gsap`, `@gsap/react`, `lenis`), packaging (`safetylens` CLI entry point), and Docker self-hosting files are active in the repository.

## Deliberate Non-Dependencies

- **No mandatory LLM API or network access:** Core consistency checks stay deterministic, reproducible, privacy-safe, and free of hallucinations.
- **No charting bloat:** Radial rings, timelines, waffle matrices, and bar meters use lightweight inline SVG/CSS rather than heavy charting libraries.
- **No external database required:** Append-only JSONL keeps reviewer feedback auditable and git-friendly.
- **No authentication / login layer:** Free, open-source, local-first by design.

## Extension Path for Regulated Production

| Prototype Component | Production Equivalent |
| :--- | :--- |
| Local JSON / sample E2B(R3) XML | Read-only ICH E2B(R3) XML / safety-database replica stream |
| Config synonym lexicons | Governed MedDRA / WHODrug / UCUM terminology services |
| `difflib` fuzzy matching | Blocking + Jaro-Winkler / Fellegi-Sunter duplicate linkage |
| Rule-based concept extraction | Hybrid rules + validated clinical NLP / OCR confidence scores |
| JSONL feedback store | Validated, access-controlled audit table with 21 CFR Part 11 / Annex 11 controls |
