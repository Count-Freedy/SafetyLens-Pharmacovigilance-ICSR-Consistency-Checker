# Contributing to SafetyLens

Contributions that improve deterministic parsing precision, reduce false positives on hard negatives, or expand synthetic edge-case coverage are welcome.

## Adding a New Check

1. **Configure thresholds & lexicons in `config.toml`:** Keep keywords, tolerances, and `[check_risk_profiles]` entries out of Python code.
2. **Create `safetylens/checks/cXX_<name>.py`:** Return immutable five-part `Finding` objects built with `make_finding(...)`, explicitly populating `what_remains_uncertain` and neutral reviewer questions.
3. **Register the check in `safetylens/checks/__init__.py`:** Place in `SINGLE_CASE_CHECKS` or `BATCH_CHECKS` and add its ID to `filters.enabled_checks` in `config.toml`.
4. **Add tests:** Every new check must pass zero-finding tests on `clean_01.json`–`clean_03.json`, include at least one positive test, and include at least one hard-negative edge case.
5. **Document the check:** Add an entry to `docs/CHECKS_REFERENCE.md` and run:
   ```bash
   python -m pytest -v
   python main.py eval --write-doc
   ```

## Design Rules

- Never auto-modify case records or claim a source passage is automatically authoritative.
- Keep core checks 100% offline and deterministic (no mandatory external APIs).
- Use only synthetic, de-identified dummy cases in `data/cases/`.
