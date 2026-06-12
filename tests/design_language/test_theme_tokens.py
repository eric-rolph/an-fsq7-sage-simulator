"""
Design Language Tests - Theme Token Palette

The chrome's visual system is Glass / Panel / Lamps / Paper (see
an_fsq7_simulator/theme.py). This guardrail keeps the palette from
drifting back into ad-hoc colors: every hex and rgba() literal in the
UI component sources must be a token from theme.ALLOWED_COLORS /
theme.ALLOWED_RGB_TUPLES. To introduce a new color, add it to theme.py
deliberately.

Before this system existed the chrome had accumulated ~37 distinct
colors; the radar scope (P14 monochrome, tested elsewhere) deserved
better neighbors.
"""

import re
from pathlib import Path

import pytest

from an_fsq7_simulator import theme

PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "an_fsq7_simulator"

# Chrome sources under palette control. Pure-data and JS-asset files
# are exempt; assets/crt_radar.js is glass-side and reviewed by hand.
CHROME_FILES = sorted(
    p for p in (PACKAGE_ROOT / "components_v2").glob("*.py")
    if p.name != "__init__.py"
) + [PACKAGE_ROOT / "interactive_sage.py"]

HEX_RE = re.compile(r"#([0-9a-fA-F]{6})\b")
RGBA_RE = re.compile(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*[,)]")


def _color_literals(path: Path):
    """Yield (lineno, literal) color usages, skipping non-color look-alikes."""
    for lineno, line in enumerate(
            path.read_text(encoding="utf-8").splitlines(), start=1):
        stripped = line.lstrip()
        if stripped.startswith("#"):  # comment line
            continue
        for m in HEX_RE.finditer(line):
            # Freesound sample references look like hex: "#371178 - Sonar"
            if line[m.end():m.end() + 2] == " -":
                continue
            yield lineno, f"#{m.group(1).lower()}"
        for m in RGBA_RE.finditer(line):
            yield lineno, (int(m.group(1)), int(m.group(2)), int(m.group(3)))


@pytest.mark.design
class TestThemeTokenPalette:
    """All chrome colors come from the theme token set."""

    def test_chrome_files_discovered(self):
        assert len(CHROME_FILES) > 15, "component glob looks broken"

    @pytest.mark.parametrize(
        "path", CHROME_FILES, ids=lambda p: p.name)
    def test_only_token_colors(self, path):
        violations = []
        for lineno, literal in _color_literals(path):
            if isinstance(literal, str):
                if literal not in theme.ALLOWED_COLORS:
                    violations.append(f"{path.name}:{lineno} {literal}")
            else:
                if literal not in theme.ALLOWED_RGB_TUPLES:
                    violations.append(f"{path.name}:{lineno} rgba{literal}")
        assert not violations, (
            "Non-token colors found (add to theme.py deliberately, or map "
            "to an existing token):\n  " + "\n  ".join(violations)
        )

    def test_token_values_are_well_formed(self):
        for color in theme.ALLOWED_COLORS:
            assert re.fullmatch(r"#[0-9a-f]{6}", color), color
        for tup in theme.ALLOWED_RGB_TUPLES:
            assert all(0 <= v <= 255 for v in tup), tup
