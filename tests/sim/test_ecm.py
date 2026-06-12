"""
Tests for the ECM system (sim/ecm.py).

Jammers degrade the radar picture over a radius, may ride a carrier track,
and die with the carrier when it is destroyed.
"""

import pytest

from an_fsq7_simulator.sim.ecm import (
    Jammer,
    ECMEnvironment,
    JAMMED_THRESHOLD,
)
from an_fsq7_simulator.state_model import Track


def make_jammer(**overrides) -> Jammer:
    """Build a default jammer, overriding fields as needed."""
    params = dict(
        jammer_id="ECM-1",
        x=0.5,
        y=0.5,
        radius=0.3,
        strength=0.8,
    )
    params.update(overrides)
    return Jammer(**params)


@pytest.mark.sim
class TestJammer:
    """Jammer geometry and clamping."""

    def test_strength_clamped_to_unit_range(self):
        assert make_jammer(strength=1.5).strength == 1.0
        assert make_jammer(strength=-0.5).strength == 0.0

    def test_radius_has_minimum(self):
        assert make_jammer(radius=0.0).radius > 0.0

    def test_full_strength_at_center(self):
        jammer = make_jammer(strength=0.8)
        assert jammer.jamming_at(0.5, 0.5) == pytest.approx(0.8)

    def test_zero_outside_radius(self):
        jammer = make_jammer(radius=0.1)
        assert jammer.jamming_at(0.9, 0.9) == 0.0

    def test_falls_off_linearly(self):
        jammer = make_jammer(strength=1.0, radius=0.2)
        halfway = jammer.jamming_at(0.5 + 0.1, 0.5)
        assert halfway == pytest.approx(0.5, abs=0.01)

    def test_inactive_jammer_radiates_nothing(self):
        jammer = make_jammer(active=False)
        assert jammer.jamming_at(0.5, 0.5) == 0.0


@pytest.mark.sim
class TestECMEnvironment:
    """ECMEnvironment jammer management and track effects."""

    def test_starts_inactive_and_empty(self):
        env = ECMEnvironment()
        assert not env.is_active
        assert env.jammers == []
        assert env.jamming_at(0.5, 0.5) == 0.0

    def test_add_and_remove_jammer(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer())
        assert env.is_active

        assert env.remove_jammer("ECM-1") is True
        assert not env.is_active
        assert env.remove_jammer("ECM-1") is False

    def test_combined_jamming_takes_max_not_sum(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(jammer_id="ECM-1", strength=0.6))
        env.add_jammer(make_jammer(jammer_id="ECM-2", strength=0.9))
        assert env.jamming_at(0.5, 0.5) == pytest.approx(0.9)

    def test_is_jammed_uses_threshold(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(strength=JAMMED_THRESHOLD + 0.1))
        assert env.is_jammed(0.5, 0.5)
        assert not env.is_jammed(0.95, 0.95)

    def test_jammer_follows_carrier_track(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(source_track_id="TGT-1", x=0.1, y=0.1))
        carrier = Track(id="TGT-1", x=0.6, y=0.7)

        env.update_positions([carrier])

        jammer = env.jammers[0]
        assert jammer.x == pytest.approx(0.6)
        assert jammer.y == pytest.approx(0.7)
        assert jammer.active

    def test_jammer_dies_with_carrier(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(source_track_id="TGT-1"))

        # Carrier destroyed / left the scope: no tracks match
        env.update_positions([Track(id="OTHER", x=0.2, y=0.2)])

        assert not env.jammers[0].active
        assert not env.is_active
        assert env.jamming_at(0.5, 0.5) == 0.0

    def test_fixed_jammer_ignores_tracks(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(source_track_id=None, x=0.3, y=0.3))
        env.update_positions([])
        jammer = env.jammers[0]
        assert jammer.active
        assert jammer.x == pytest.approx(0.3)

    def test_apply_to_tracks_sets_and_clears_flag(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(radius=0.2, strength=0.9))
        inside = Track(id="T-IN", x=0.5, y=0.5)
        outside = Track(id="T-OUT", x=0.95, y=0.95)

        jammed = env.apply_to_tracks([inside, outside])

        assert jammed == 1
        assert inside.jammed is True
        assert outside.jammed is False

        # Jammer silenced: flag must clear on the next application
        env.clear()
        env.apply_to_tracks([inside, outside])
        assert inside.jammed is False

    def test_carrier_track_is_not_flagged_jammed(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(source_track_id="TGT-1", radius=0.3))
        carrier = Track(id="TGT-1", x=0.5, y=0.5)
        victim = Track(id="TGT-2", x=0.5, y=0.55)

        env.update_positions([carrier, victim])
        env.apply_to_tracks([carrier, victim])

        assert carrier.jammed is False  # the strobe origin stays visible
        assert victim.jammed is True

    def test_to_dicts_excludes_inactive_jammers(self):
        env = ECMEnvironment()
        env.add_jammer(make_jammer(jammer_id="ECM-LIVE"))
        env.add_jammer(make_jammer(jammer_id="ECM-DEAD", active=False))

        payload = env.to_dicts()

        assert len(payload) == 1
        assert payload[0]["id"] == "ECM-LIVE"
        assert set(payload[0].keys()) == {"id", "x", "y", "radius", "strength"}
