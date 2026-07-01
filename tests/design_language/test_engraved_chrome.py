"""
Design Language Tests - Engraved Chrome (no emoji)

The console fiction breaks the moment a full-color pictographic glyph
appears on 1958 panel steel. Chrome may use the engraved glyph set in
theme.ALLOWED_GLYPHS (monochrome text-presentation geometry and period
symbols: check marks, warning triangles, lamp dots, the GCI pentagon).
Everything pictographic — and the U+FE0F variation selector that forces
emoji presentation — is banned.

Companion to test_theme_tokens.py (palette) — together they pin the
Glass / Panel / Lamps / Paper system in place.
"""

import re
from pathlib import Path

import pytest

from an_fsq7_simulator import theme

PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "an_fsq7_simulator"

CHROME_FILES = sorted(
    p for p in (PACKAGE_ROOT / "components_v2").glob("*.py")
    if p.name != "__init__.py"
) + [PACKAGE_ROOT / "interactive_sage.py"]

# Pictographic / symbol ranges that read as emoji on panel steel.
SUSPECT_RE = re.compile(
    "[\U0001F000-\U0001FAFF"   # all pictographs, transport, symbols
    "\U00002600-\U000027BF"    # misc symbols + dingbats
    "\U00002B00-\U00002BFF"    # arrows/shapes block (contains ⬟)
    "\U0001F900-\U0001F9FF"    # supplemental symbols
    "\U000023E9-\U000023FA"    # media control glyphs (⏸ etc.)
    "\U00002139"               # information source
    "\U0000FE0F]"              # variation selector-16 (forces emoji)
)


def find_violations(path: Path):
    violations = []
    for lineno, line in enumerate(
            path.read_text(encoding="utf-8").splitlines(), start=1):
        for ch in SUSPECT_RE.findall(line):
            if ch not in theme.ALLOWED_GLYPHS:
                violations.append(
                    f"{path.name}:{lineno} U+{ord(ch):04X} {ch!r}")
    return violations


@pytest.mark.design
class TestEngravedChrome:
    """Chrome glyphs stay within the engraved set — no emoji."""

    @pytest.mark.parametrize("path", CHROME_FILES, ids=lambda p: p.name)
    def test_no_pictographic_glyphs(self, path):
        violations = find_violations(path)
        assert not violations, (
            "Pictographic glyphs found (replace with text legends or a "
            "theme.ALLOWED_GLYPHS mark):\n  " + "\n  ".join(violations)
        )

    def test_allowed_glyphs_are_singletons(self):
        for glyph in theme.ALLOWED_GLYPHS:
            assert len(glyph) == 1, repr(glyph)
