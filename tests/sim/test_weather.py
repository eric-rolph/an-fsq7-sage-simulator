"""
Tests for the weather system (sim/weather.py).

Weather cells drift across the scope, produce clutter, and obscure tracks
inside heavy precipitation.
"""

import pytest

from an_fsq7_simulator.sim.weather import (
    WeatherCell,
    WeatherSystem,
    OBSCURE_THRESHOLD,
)
from an_fsq7_simulator.state_model import Track


def make_cell(**overrides) -> WeatherCell:
    """Build a default cell, overriding fields as needed."""
    params = dict(
        cell_id="WX-1",
        x=0.5,
        y=0.5,
        radius=0.2,
        intensity=0.8,
    )
    params.update(overrides)
    return WeatherCell(**params)


@pytest.mark.sim
class TestWeatherCell:
    """WeatherCell geometry and clamping."""

    def test_intensity_clamped_to_unit_range(self):
        assert make_cell(intensity=1.7).intensity == 1.0
        assert make_cell(intensity=-0.3).intensity == 0.0

    def test_radius_has_minimum(self):
        assert make_cell(radius=0.0).radius > 0.0

    def test_clutter_full_intensity_at_center(self):
        cell = make_cell(intensity=0.8)
        assert cell.clutter_at(0.5, 0.5) == pytest.approx(0.8)

    def test_clutter_zero_outside_radius(self):
        cell = make_cell(radius=0.1)
        assert cell.clutter_at(0.9, 0.9) == 0.0

    def test_clutter_falls_off_linearly_with_distance(self):
        cell = make_cell(intensity=1.0, radius=0.2)
        halfway = cell.clutter_at(0.5 + 0.1, 0.5)  # at radius/2
        assert halfway == pytest.approx(0.5, abs=0.01)

    def test_clutter_zero_exactly_at_edge(self):
        cell = make_cell(intensity=1.0, radius=0.2)
        assert cell.clutter_at(0.7, 0.5) == pytest.approx(0.0, abs=0.01)


@pytest.mark.sim
class TestWeatherSystem:
    """WeatherSystem cell management, drift, and track effects."""

    def test_starts_inactive_and_empty(self):
        system = WeatherSystem()
        assert not system.is_active
        assert system.cells == []
        assert system.clutter_at(0.5, 0.5) == 0.0

    def test_add_and_remove_cell(self):
        system = WeatherSystem()
        system.add_cell(make_cell())
        assert system.is_active
        assert len(system.cells) == 1

        assert system.remove_cell("WX-1") is True
        assert not system.is_active
        assert system.remove_cell("WX-1") is False  # already gone

    def test_add_cell_with_same_id_replaces(self):
        system = WeatherSystem()
        system.add_cell(make_cell(intensity=0.3))
        system.add_cell(make_cell(intensity=0.9))
        assert len(system.cells) == 1
        assert system.cells[0].intensity == 0.9

    def test_clear_removes_all_cells(self):
        system = WeatherSystem()
        system.add_cell(make_cell(cell_id="WX-1"))
        system.add_cell(make_cell(cell_id="WX-2", x=0.2))
        system.clear()
        assert not system.is_active

    def test_tick_drifts_cell(self):
        system = WeatherSystem()
        system.add_cell(make_cell(drift_vx=0.01, drift_vy=-0.005))
        system.tick(2.0)
        cell = system.cells[0]
        assert cell.x == pytest.approx(0.52)
        assert cell.y == pytest.approx(0.49)

    def test_tick_wraps_cell_at_boundary(self):
        system = WeatherSystem()
        system.add_cell(make_cell(x=0.99, radius=0.1, drift_vx=0.1))
        # Drift well past the right edge: should wrap to the left side
        for _ in range(5):
            system.tick(1.0)
        cell = system.cells[0]
        assert -0.2 <= cell.x <= 1.2

    def test_combined_clutter_takes_max_not_sum(self):
        system = WeatherSystem()
        system.add_cell(make_cell(cell_id="WX-1", intensity=0.6))
        system.add_cell(make_cell(cell_id="WX-2", intensity=0.9))
        # Both centered at (0.5, 0.5): max wins, never exceeds 1.0
        assert system.clutter_at(0.5, 0.5) == pytest.approx(0.9)

    def test_obscures_uses_threshold(self):
        system = WeatherSystem()
        system.add_cell(make_cell(intensity=OBSCURE_THRESHOLD + 0.1))
        assert system.obscures(0.5, 0.5)
        assert not system.obscures(0.9, 0.9)

    def test_weak_cell_does_not_obscure(self):
        system = WeatherSystem()
        system.add_cell(make_cell(intensity=OBSCURE_THRESHOLD - 0.1))
        assert not system.obscures(0.5, 0.5)

    def test_apply_to_tracks_sets_and_clears_flag(self):
        system = WeatherSystem()
        system.add_cell(make_cell(intensity=0.9, radius=0.1))
        inside = Track(id="T-IN", x=0.5, y=0.5)
        outside = Track(id="T-OUT", x=0.9, y=0.9)

        obscured = system.apply_to_tracks([inside, outside])

        assert obscured == 1
        assert inside.weather_obscured is True
        assert outside.weather_obscured is False

        # Cell dissipates: flag must clear on the next application
        system.clear()
        system.apply_to_tracks([inside, outside])
        assert inside.weather_obscured is False

    def test_to_dicts_serializes_cells(self):
        system = WeatherSystem()
        system.add_cell(make_cell(kind="storm"))
        payload = system.to_dicts()
        assert payload == [{
            "id": "WX-1",
            "x": 0.5,
            "y": 0.5,
            "radius": 0.2,
            "intensity": 0.8,
            "kind": "storm",
        }]
