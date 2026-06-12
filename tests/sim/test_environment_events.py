"""
Tests for weather/ECM scenario events and the advanced scenarios that use
them (Scenario 8-10).
"""

import pytest

from an_fsq7_simulator.sim import scenarios
from an_fsq7_simulator.sim.scenario_events import (
    EventType,
    EventTimeline,
    SCENARIO_EVENTS,
    create_weather_start_event,
    create_weather_stop_event,
    create_ecm_start_event,
    create_ecm_stop_event,
    get_events_for_scenario,
)


@pytest.mark.sim
class TestEnvironmentEventFactories:
    """Factory functions for weather/ECM events."""

    def test_weather_start_event_payload(self):
        event = create_weather_start_event(
            10.0, cell_id="WX-1", x=0.3, y=0.4, radius=0.15, intensity=0.7,
            drift_vx=0.01, drift_vy=-0.02, kind="storm", message="STORM"
        )
        assert event.event_type == EventType.WEATHER_START
        assert event.trigger_time == 10.0
        assert event.data["cell_id"] == "WX-1"
        assert event.data["x"] == 0.3
        assert event.data["radius"] == 0.15
        assert event.data["intensity"] == 0.7
        assert event.data["drift_vx"] == 0.01
        assert event.data["kind"] == "storm"
        assert event.data["message"] == "STORM"

    def test_weather_stop_event_payload(self):
        event = create_weather_stop_event(60.0, cell_id="WX-1")
        assert event.event_type == EventType.WEATHER_STOP
        assert event.data["cell_id"] == "WX-1"
        assert event.data["message"] is None

    def test_ecm_start_event_payload(self):
        event = create_ecm_start_event(
            12.0, jammer_id="ECM-1", radius=0.3, strength=0.85,
            source_track_id="TGT-9001", message="JAMMING"
        )
        assert event.event_type == EventType.ECM_START
        assert event.data["jammer_id"] == "ECM-1"
        assert event.data["radius"] == 0.3
        assert event.data["strength"] == 0.85
        assert event.data["source_track_id"] == "TGT-9001"

    def test_ecm_start_event_defaults_to_fixed_position(self):
        event = create_ecm_start_event(5.0, jammer_id="ECM-1", x=0.2, y=0.8)
        assert event.data["source_track_id"] is None
        assert event.data["x"] == 0.2
        assert event.data["y"] == 0.8

    def test_ecm_stop_event_payload(self):
        event = create_ecm_stop_event(95.0, jammer_id="ECM-1", message="CEASED")
        assert event.event_type == EventType.ECM_STOP
        assert event.data["jammer_id"] == "ECM-1"
        assert event.data["message"] == "CEASED"

    def test_environment_events_trigger_through_timeline(self):
        """Environment events flow through EventTimeline like any other."""
        timeline = EventTimeline([
            create_weather_start_event(
                10.0, cell_id="WX-1", x=0.5, y=0.5, radius=0.1, intensity=0.5
            ),
            create_ecm_start_event(20.0, jammer_id="ECM-1"),
        ])
        timeline.reset(0.0)

        # Before either trigger time: nothing fires (world time in ms)
        assert timeline.check_and_trigger(5_000, state=None) == []

        # Weather fires at 10s, ECM not yet
        fired = timeline.check_and_trigger(12_000, state=None)
        assert [e.event_type for e in fired] == [EventType.WEATHER_START]

        # ECM fires at 20s; weather does not re-fire
        fired = timeline.check_and_trigger(25_000, state=None)
        assert [e.event_type for e in fired] == [EventType.ECM_START]


@pytest.mark.sim
class TestAdvancedScenarios:
    """Scenario 8-10 definitions and their event timelines."""

    def test_new_scenarios_registered(self):
        names = scenarios.list_scenarios()
        assert "Scenario 8 - Storm Front" in names
        assert "Scenario 9 - ECM Corridor" in names
        assert "Scenario 10 - Combined Arms" in names

    def test_every_scenario_has_event_list_entry(self):
        """SCENARIO_EVENTS stays in sync with the scenario registry."""
        for name in scenarios.list_scenarios():
            assert name in SCENARIO_EVENTS, f"No event list for {name}"

    def test_scenario_8_uses_weather_events(self):
        events = get_events_for_scenario("Scenario 8 - Storm Front")
        types = [e.event_type for e in events]
        assert EventType.WEATHER_START in types
        assert EventType.WEATHER_STOP in types
        # The hostile that hides in the storm
        spawns = [e for e in events if e.event_type == EventType.SPAWN_TRACK]
        assert any(e.data["track_id"] == "TGT-8005" for e in spawns)

    def test_scenario_9_jammer_rides_the_ew_carrier(self):
        events = get_events_for_scenario("Scenario 9 - ECM Corridor")
        ecm_events = [e for e in events if e.event_type == EventType.ECM_START]
        assert len(ecm_events) == 1
        carrier_id = ecm_events[0].data["source_track_id"]
        assert carrier_id == "TGT-9001"
        # The carrier must exist in the scenario's initial targets
        scenario = scenarios.get_scenario("Scenario 9 - ECM Corridor")
        target_ids = {t.target_id for t in scenario.targets}
        assert carrier_id in target_ids

    def test_scenario_10_combines_weather_and_ecm(self):
        events = get_events_for_scenario("Scenario 10 - Combined Arms")
        types = [e.event_type for e in events]
        assert EventType.WEATHER_START in types
        assert EventType.ECM_START in types
        assert EventType.ECM_STOP in types
        assert EventType.WEATHER_STOP in types

    def test_scenario_10_carrier_jammer_references_real_track(self):
        events = get_events_for_scenario("Scenario 10 - Combined Arms")
        scenario = scenarios.get_scenario("Scenario 10 - Combined Arms")
        target_ids = {t.target_id for t in scenario.targets}
        for event in events:
            if event.event_type == EventType.ECM_START:
                source = event.data.get("source_track_id")
                if source is not None:
                    assert source in target_ids

    def test_new_scenarios_have_learning_objectives(self):
        for name in ["Scenario 8 - Storm Front",
                     "Scenario 9 - ECM Corridor",
                     "Scenario 10 - Combined Arms"]:
            scenario = scenarios.get_scenario(name)
            assert scenario.learning_objectives, f"{name} missing objectives"
            assert scenario.difficulty in (
                "beginner", "intermediate", "advanced", "expert"
            )

    def test_new_scenarios_load_into_simulator(self):
        from an_fsq7_simulator.sim.sim_loop import Simulator
        for name in ["Scenario 8 - Storm Front",
                     "Scenario 9 - ECM Corridor",
                     "Scenario 10 - Combined Arms"]:
            simulator = Simulator()
            scenarios.load_scenario(simulator, name)
            assert len(simulator.radar_targets) > 0, f"{name} loaded no targets"
