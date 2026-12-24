"""The way in: the film, the training folder and the pencil marks."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

from tests.answers import SOLUTIONS

ROOT = Path(__file__).resolve().parent.parent


@pytest.mark.skipif(shutil.which("node") is None, reason="node runs the check")
def test_a_newcomer_is_shown_the_way_in_and_nothing_is_given_away():
    """tools/check_onboarding.mjs, with the answers it must not find."""
    phrases = list(SOLUTIONS.values()) if isinstance(SOLUTIONS, dict) else list(SOLUTIONS)
    done = subprocess.run(
        ["node", "tools/check_onboarding.mjs"],
        cwd=ROOT, capture_output=True, text=True, timeout=120,
        env={**os.environ, "ONBOARDING_ANSWERS": json.dumps({"SOLUTIONS": phrases})},
    )
    assert done.returncode == 0, (done.stdout + done.stderr)[-3000:]
    assert "onboarding check passed" in done.stdout
