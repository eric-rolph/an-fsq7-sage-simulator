"""Unit & contract tests for RSI console ergonomics, light-gun auto-arm, and static scripts."""

from __future__ import annotations

from pathlib import Path

from an_fsq7_simulator import interactive_sage as sage
from an_fsq7_simulator.components_v2 import geographic_overlays

ROOT = Path(__file__).resolve().parents[2]


def test_static_audio_and_keyboard_assets_exist():
    for name in ("crt_radar.js", "sage_audio.js", "sage_keyboard.js"):
        path = ROOT / "assets" / name
        assert path.is_file(), f"Missing static asset: {name}"
        assert path.stat().st_size > 500


def test_cities_helper_returns_valid_geopoints():
    cities = geographic_overlays.GeographicOverlays.get_cities()
    assert len(cities) >= 4
    for city in cities:
        assert 0.0 <= city.x <= 1.0
        assert 0.0 <= city.y <= 1.0
        assert city.label


def test_knots_to_screen_balanced_for_1x_play():
    # At 450 kts, a bomber should take >= 40 sim-seconds to traverse 0.45 screen units
    speed_units = 450 * sage.KNOTS_TO_SCREEN
    traverse_s = 0.45 / speed_units
    assert traverse_s >= 40.0
    assert traverse_s <= 90.0


def test_tactical_console_module_exports_components():
    from an_fsq7_simulator.components_v2 import tactical_console

    assert callable(tactical_console.contact_roster_panel)
    assert callable(tactical_console.interceptor_fleet_strip)
    assert callable(tactical_console.docked_tactical_console)
