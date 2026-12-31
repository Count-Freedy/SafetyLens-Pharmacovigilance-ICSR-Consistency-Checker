# Contributing to SafetyLens

Contributions are welcome — whether you're expanding deterministic pharmacovigilance rules, adding tricky synthetic edge cases, hardening ICH E2B(R3) parsing, or refining the React/Three.js 3D Studio.

---

## 1. Python Engine & New Consistency Checks

1. **Configure thresholds & lexicons in `config.toml`:** Keep keywords, tolerances, and `[check_risk_profiles]` entries out of Python code.
2. **Create `safetylens/checks/cXX_<name>.py`:** Return immutable five-part `Finding` objects built with `make_finding(...)`, explicitly populating `what_remains_uncertain` and neutral reviewer questions.
3. **Register the check in `safetylens/checks/__init__.py`:** Place in `SINGLE_CASE_CHECKS` or `BATCH_CHECKS` and add its ID to `filters.enabled_checks` in `config.toml`.
4. **Enforce clean-baseline zero-FPR testing:** Every new check must:
   - Return **zero findings** on `clean_01.json`–`clean_03.json` and hard negatives.
   - Include at least one positive defect test and one realistic edge-case / negation guardrail test.
5. **Update docs & verify:**
   - Add an entry to `docs/CHECKS_REFERENCE.md` and `docs/TEST_CASES_CATALOG.md`.
   - Run:
     ```bash
     python -m pytest -v
     python main.py eval --write-doc
     ```

---

## 2. Frontend 3D Studio (`frontend/`)

SafetyLens Studio is built with React 19, TypeScript, Vite 6, Tailwind CSS v4, and Three.js.

```bash
cd frontend
npm install
npm run dev      # Local dev server (proxies /api to http://127.0.0.1:8000)
npm run build    # Must pass with 0 TypeScript errors and 0 chunk warnings
```

### Frontend Standards
- **Design tokens first:** Use CSS variable tokens from `frontend/src/index.css` (**Obsidian Pro** `#09090B` + `#F97316` dark / **Editorial Ivory** `#F8F6F1` + `#C2410C` light) — never reintroduce neon blue/cyan/indigo utility classes or OS-dependent `dark:` overrides.
- **WebGL & motion hygiene:** Reuse `frontend/src/lib/threeUtils.ts` (`getCappedPixelRatio()` `<= 1.5`, `prefersReducedMotion()`, and `disposeScene()`), and pause `requestAnimationFrame` when `document.hidden` or off-screen.
- **Static GitHub Pages parity:** Keep hash-safe routing (`#/workbench`, etc.) and ensure changes degrade gracefully in Static Preview Mode (`frontend/src/api.ts`).
- **Accessibility & responsiveness:** Prevent horizontal overflow (`overflow-x-clip`, `min-w-0`), keep WCAG AA text contrast in both themes, and preserve keyboard navigation (`Ctrl+K` / `⌘K`, `J/K/C/D/F`, `Esc`).

---

## 3. Core Design Rules

- Never auto-modify case records or claim a source passage is automatically authoritative.
- Keep core checks 100% offline, deterministic, and API-key-free.
- Use **only** synthetic, de-identified dummy cases in `data/cases/` and `data/e2b_samples/`.
- Never fabricate benchmarks or evaluation metrics.
