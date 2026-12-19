"""Optional, disabled-by-default LLM phrasing adapter boundary.

Detection, arithmetic, date comparisons, evidence quotes, and risk scores ALWAYS remain
deterministic and immutable. When explicitly enabled in config.toml and backed by a
user-supplied callable/provider, this adapter may polish only `what_needs_review`.
"""

from __future__ import annotations

import os
from collections.abc import Callable
from dataclasses import replace

from safetylens.config import LLMExplainerConfig
from safetylens.models import Finding

RephraseFn = Callable[[Finding, str], str]


def polish_review_question(
    finding: Finding,
    llm_config: LLMExplainerConfig,
    rephrase_fn: RephraseFn | None = None,
) -> Finding:
    """Optionally polish a Finding's review question while locking all other fields."""
    if not llm_config.enabled or llm_config.provider.lower() in {"", "none"}:
        return finding

    api_key = os.environ.get(llm_config.api_key_env_var, "")
    if not api_key or rephrase_fn is None:
        return finding

    candidate = rephrase_fn(finding, api_key).strip()
    if not candidate:
        return finding
    return replace(finding, what_needs_review=candidate)
