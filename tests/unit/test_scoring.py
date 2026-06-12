"""
Tests for debrief scoring: component breakdown, adversity bonus,
classification ground truth, and scenario time limits.
"""

import pytest

from an_fsq7_simulator import state_model
from an_fsq7_simulator.sim import scenarios


@pytest.mark.unit
class TestScoreBreakdown:
    """Component scores and adversity bonus in ScenarioMetrics."""

    def _full_marks(self) -> state_model.ScenarioMetrics:
        metrics = state_model.ScenarioMetrics()
        metrics.tracks_detected = 4
        metrics.tracks_total = 4
        metrics.correct_classifications = 4
        metrics.total_classifications = 4
        metrics.successful_intercepts = 2
        metrics.attempted_intercepts = 2
        return metrics

    def test_component_scores_stored(self):
        metrics = state_model.ScenarioMetrics()
        metrics.tracks_detected = 5
        metrics.tracks_total = 10          # 50%
        metrics.correct_classifications = 3
        metrics.total_classifications = 4  # 75%
        metrics.successful_intercepts = 1
        metrics.attempted_intercepts = 2   # 50%

        metrics.calculate_overall_score()

        assert metrics.detection_score == pytest.approx(50.0)
        assert metrics.classification_score == pytest.approx(75.0)
        assert metrics.intercept_score == pytest.approx(50.0)
        # 50*0.3 + 75*0.4 + 50*0.3 = 60
        assert metrics.overall_score == pytest.approx(60.0)

    def test_no_adversity_means_no_bonus(self):
        metrics = self._full_marks()
        metrics.calculate_overall_score()
        assert metrics.adversity_bonus == 0.0

    def test_adversity_bonus_per_classification(self):
        metrics = state_model.ScenarioMetrics()
        metrics.tracks_detected = 1
        metrics.tracks_total = 2  # 50% detection -> weighted 15
        metrics.adversity_classifications = 2

        metrics.calculate_overall_score()

        assert metrics.adversity_bonus == pytest.approx(6.0)  # 2 x 3.0
        assert metrics.overall_score == pytest.approx(15.0 + 6.0)

    def test_adversity_bonus_capped(self):
        metrics = state_model.ScenarioMetrics()
        metrics.adversity_classifications = 100
        metrics.calculate_overall_score()
        assert metrics.adversity_bonus == pytest.approx(
            state_model.ScenarioMetrics.ADVERSITY_BONUS_CAP)

    def test_overall_score_capped_at_100(self):
        metrics = self._full_marks()  # weighted = 100
        metrics.adversity_classifications = 5
        metrics.calculate_overall_score()
        assert metrics.overall_score == 100.0

    def test_to_dict_includes_breakdown_fields(self):
        metrics = self._full_marks()
        metrics.adversity_classifications = 1
        metrics.time_limit_seconds = 240
        metrics.time_expired = True
        metrics.calculate_overall_score()

        payload = metrics.to_dict()

        for key in ("detection_score", "classification_score",
                    "intercept_score", "adversity_classifications",
                    "adversity_bonus", "time_limit_seconds", "time_expired"):
            assert key in payload, f"to_dict missing {key}"
        assert payload["time_expired"] is True
        assert payload["adversity_bonus"] == pytest.approx(3.0)


@pytest.mark.unit
class TestExpectedClassification:
    """Ground-truth rules for scoring operator classifications."""

    def test_explicit_types_keep_identity(self):
        assert state_model.expected_classification("FRIENDLY", "LOW") == "friendly"
        assert state_model.expected_classification("hostile", "HIGH") == "hostile"
        assert state_model.expected_classification("MISSILE", "CRITICAL") == "missile"

    def test_high_threat_aircraft_is_hostile(self):
        assert state_model.expected_classification("AIRCRAFT", "HIGH") == "hostile"
        assert state_model.expected_classification("aircraft", "CRITICAL") == "hostile"

    def test_low_threat_aircraft_is_judgment_call(self):
        assert state_model.expected_classification("AIRCRAFT", "LOW") == ""
        assert state_model.expected_classification("AIRCRAFT", "MEDIUM") == ""

    def test_unknown_is_judgment_call(self):
        assert state_model.expected_classification("UNKNOWN", "HIGH") == ""
        assert state_model.expected_classification("", "LOW") == ""


@pytest.mark.sim
class TestScenarioTimeLimits:
    """Time-pressure configuration on scenarios."""

    def test_timed_scenarios_have_limits(self):
        assert scenarios.get_scenario(
            "Scenario 7 - Saturated Defense").time_limit_seconds == 150
        assert scenarios.get_scenario(
            "Scenario 9 - ECM Corridor").time_limit_seconds == 240
        assert scenarios.get_scenario(
            "Scenario 10 - Combined Arms").time_limit_seconds == 210

    def test_training_scenarios_are_untimed(self):
        for name in ["Demo 1 - Three Inbound",
                     "Demo 4 - Patrol Route",
                     "Scenario 8 - Storm Front"]:
            assert scenarios.get_scenario(name).time_limit_seconds == 0

    def test_every_scenario_has_nonnegative_limit(self):
        for name in scenarios.list_scenarios():
            assert scenarios.get_scenario(name).time_limit_seconds >= 0
