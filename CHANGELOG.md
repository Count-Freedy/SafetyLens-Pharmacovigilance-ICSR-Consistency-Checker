# Changelog

## [1.0.0] — 2026-12-31

Production-grade `v1.0.0` release unifying the hardened offline Python engine, self-hosting packaging, full documentation suite, and the redesigned Obsidian Pro & Editorial Ivory 3D Studio:

### Brand, Design System & 3D Studio
- **Obsidian Pro & Editorial Ivory Theme:** Replaced legacy cool-blue styling with matte obsidian (`#09090B` + ember orange `#F97316`) and warm alabaster (`#F8F6F1` + burnt orange `#C2410C`), synced `color-scheme` and `localStorage`, and introduced the bespoke **Aperture Shield** SVG logo (`SafetyLensLogo.tsx` + `favicon.svg`) and social OpenGraph/Twitter meta tags.
- **5-Route Hash-Safe Architecture:** Added floating glass pill navigation (`Overview`, `Workbench`, `How It Works`, `Sandbox`, `About`) with `manualChunks` code splitting (`0` Vite warnings), global physics-based interactive dot matrix (`InteractiveDotGrid.tsx`), non-stop capability marquee, and zero-login open-source maintainer hub (`Count Freedy` / `@Count-Freedy`).
- **3D Scroll Story & Upgraded WebGL Scenes:** Added scroll-driven `OverviewStoryCanvas` (`gsap` + `@gsap/react` + `lenis` + `three`, capped DPR `<= 1.5`, hidden/reduced-motion guards, full disposal), distinct status geometry + Spread/Flow/Auto-Orbit/Click-to-Focus controls in `RiskUniverse3D`, and `TP` / `Stress Impact` / `F2 Score` tower height toggles in `EvalMetrics3D`.
- **Workflow UX & Accessibility:** Replaced the blurred modal tour with a 5-step unblurred SVG-mask **Spotlight Coachmark Tour** (`WalkthroughModal.tsx`), added global **`Ctrl+K` / `⌘K` Command Palette**, shareable case deep links (`#/workbench?case=ICSR-103`), viewport-clamped portal `InfoTip` and `? Shortcuts` popovers, unified `SandboxView` (`Daily Dose (C4)` sync + sample ICH E2B(R3) XML loader), and `ChannelBadge` disambiguation (`vs. Source Doc` / `vs. Narrative`).

### Documentation Suite
- Added **[docs/PLAIN_ENGLISH_GUIDE.md](docs/PLAIN_ENGLISH_GUIDE.md)** (60-second jargon-free guide), **[docs/PROBLEM_AND_SOLUTION.md](docs/PROBLEM_AND_SOLUTION.md)** (problem analysis, trade-offs, deployment modes), and **[docs/TEST_CASES_CATALOG.md](docs/TEST_CASES_CATALOG.md)** (verifiable 25-case & 88-test catalog).
- Rewrote [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), redesigned Obsidian/Ember SVG visuals (`docs/assets/*.svg`), and synced [README.md](README.md), [docs/TECH_STACK.md](docs/TECH_STACK.md), [docs/SHOWCASE.md](docs/SHOWCASE.md), and [CONTRIBUTING.md](CONTRIBUTING.md).

### Security Hardening, Packaging & Verification
- **Hardened ICH E2B(R3) XML Parsing:** Switched `safetylens/e2b_loader.py` to `defusedxml` (`>=0.7.1`) with explicit `<!DOCTYPE` / `<!ENTITY` pre-check rejecting XXE and Billion-Laughs payloads, plus strict integer/range guards (`C.1.version`, `D.2.2a`, `page`).
- **Hardened FastAPI Backend (`api/server.py`):** Added env-driven `SAFETYLENS_ALLOWED_ORIGINS` CORS allowlist (no wildcard+credentials), `2 MB` request body cap (`413 payload_too_large`), security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`), structured JSON request logging (no raw payload leakage), uniform JSON error schemas, and `GET /api/health` + `GET /api/ready` probes.
- **Unified `1.0.0` Packaging & Docker Self-Hosting:** Unified versions across `safetylens/__init__.py`, `pyproject.toml`, `api/server.py`, and `frontend/package.json`; added `[project.scripts]` CLI entry point (`safetylens`), `.dockerignore`, multi-stage non-root `Dockerfile` (Node 22 Alpine → Python 3.12-slim), and `docker-compose.yml`.
- **Expanded Verification & Synced Metrics:** Expanded test suite to **`88` passing tests** across `7` modules (`tests/test_security_and_hardening.py` adds 23 XML security, FastAPI hardening, edge-case, and CLI tests) while preserving **`0.0%` clean FPR** and reconciled `10/10` low-prevalence reporting. Latest 50-run benchmark latency: **`2.733 ms/case`** (`p95 2.830 ms/case`, `~366 cases/sec`).

## 0.4.0 — 2026-12-19

Frontend-only enterprise UX & 3D studio overhaul (backend API unchanged):

- Added dual enterprise theme (**Midnight Pro** ↔ **Clinical Daylight**) persisted in `localStorage`, refined glass surfaces, custom scrollbars, and sticky headers.
- Added **6-step interactive Guided Walkthrough**, first-visit welcome banner, plain-English glossary for `C1–C15` and uncertainty tags, and contextual `(i)` `InfoTip` popovers across metrics, KPIs, badges, and rules.
- Upgraded **3D Case Risk Universe** (`RiskUniverse3D.tsx`) with camera fly-to presets, status-filter dimming, animated energy pulses on cross-case arcs, fullscreen toggle, and theme sync.
- Added **3D Benchmark Prism City** (`EvalMetrics3D.tsx`) for `C1–C15` metrics and **Live 3D Risk Beacon** (`MiniRiskBeacon3D.tsx`) inside the Live Analyzer.
- Overhauled **Review Queue** (Split Inbox ⇄ Cards, triage progress bar, review-state tabs, sorting, inline reviewer notes, 5-step vertical stepper, `J`/`K`/`C`/`D`/`F` shortcuts), **Live Analyzer** (Visual Guided Form Builder + 4 presets + JSON/XML mode), **Cases Directory** (Portfolio Card Grid ⇄ Sortable Table with radial Consistency rings), **Rule Health & Eval** (smoke-detector analogies, precision cards, 100-dot low-prevalence waffle matrix), and **Import / Export Data Hub** modal.

## 0.3.0 — 2026-12-19

- Added full-stack **SafetyLens Studio** web app: **FastAPI REST backend** (`api/server.py`) + **React 19 / TypeScript / Vite / Tailwind CSS / Three.js** frontend (`frontend/`).
- Added interactive **3D Case Risk Universe** (`RiskUniverse3D.tsx`) mapping `Completeness × Consistency × Risk Depth` with WebGL `OrbitControls`, glowing `HOLD_BEFORE_LOCK` rings, translucent *"Complete but Inconsistent"* danger slab, and curved cross-case links (`C9`, `C10`, `C14`).
- Added **Slide-Over Side-by-Side Evidence Inspector**, **Live Drag-and-Drop JSON / ICH E2B(R3) XML Analyzer**, server-persisted **Human-in-the-Loop Feedback & Rule-Health Dashboard**, and **Live Adversarial Stress Test Runner**.
- Added FastAPI integration tests (`tests/test_api.py`), bringing total automated tests to **`65` passing**.

## 0.2.0 — 2026-12-19

- Added read-only **ICH E2B(R3)-style XML ingestion** (`safetylens/e2b_loader.py`) with UCUM dosing-interval conversion (`0.5 d` → `twice daily`, `8 h` → `three times daily`) and sample XML (`data/e2b_samples/sample_e2b_r3_icsr.xml`).
- Added **orthogonal Completeness × Consistency pre-lock readiness gate** (`safetylens/readiness.py`, `main.py readiness`, `--strict` exit code `2`) demonstrating well-documented cases (`1.00` completeness) that still hold before lock.
- Added **adversarial perturbation stress testing & 10% low-prevalence alert-burden simulation** (`safetylens/stress_test.py`, `main.py stress`), exposing real whitespace/OCR gaps and fixing PDF/email repeated-whitespace normalization across checks (eliminating a double-space `C5` negation bypass!).
- Upgraded interactive HTML workbench (`safetylens/html_report.py`) with an inline SVG **Completeness vs. Consistency Quadrant**, readiness status badges, and highlighted evidence quotes.
- Reduced mean latency to **`3.35 ms/case`** (`p95 6.13 ms`); expanded `pytest` suite to **`61` passing tests**.

## 0.1.0 — 2026-12-19

Initial public release of **SafetyLens**:

- Deterministic parsing utilities for clinical units (`Decimal`, Unicode `µg`/`μg`/`mcg`), dates (ISO, DMY/MDY ambiguity, partial dates), dosing frequency / compound regimens, and ConText-style negation & temporality scoping.
- Fifteen ICH E2B(R3)-aligned consistency checks (`C1–C15`) covering strength, dates/timelines, frequency, daily-dose math, hospitalisation seriousness, outcome conflicts, stale product names, uncoded symptoms, dechallenge/peer causality, label effective-date/jurisdiction validity, label regimen limits, partial follow-up propagation, demographic conflicts, fuzzy duplicate linkage, and source traceability.
- Strict five-part finding format with risk-based prioritization and OCR/transposition uncertainty tagging.
- Append-only human-in-the-loop feedback store (`feedback` / `health` CLI commands) with noisy-rule precision alerts.
- Zero-dependency interactive HTML reviewer workbench (`--html-out`) with inline SVG case timelines and JSONL feedback export, plus optional Streamlit workbench (`app.py`) and disabled-by-default LLM phrasing hook.
- Synthetic 25-case benchmark, evaluation harness generating `docs/EVALUATION.md`, and GitHub Actions CI.
