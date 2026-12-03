"""Comprehensive unit tests for weather and load-weight risk calculations."""

import pytest

from risk_engine.calculator import (
    calculate_checkpoint_risk,
    calculate_rain_risk,
    calculate_snow_risk,
    calculate_wind_risk,
)
from risk_engine.summary import compute_checkpoint_mile_spans, summarize_route_risk
from risk_engine.thresholds import RiskLevel


class TestWindRiskAndLoadOverrides:
    def test_wind_below_25_is_low(self):
        res = calculate_wind_risk(24.9, 50000)
        assert res.effective_risk == RiskLevel.LOW
        assert res.load_override_applied is False

    def test_wind_at_25_is_moderate(self):
        res = calculate_wind_risk(25.0, 50000)
        assert res.effective_risk == RiskLevel.MODERATE
        assert res.load_override_applied is False

    def test_wind_at_35_normal_load_is_high(self):
        res = calculate_wind_risk(35.0, 40000)  # boundary: <= 40,000 does not trigger
        assert res.effective_risk == RiskLevel.HIGH
        assert res.load_override_applied is False

    def test_wind_35_to_44_heavy_load_over_40000_escalates_to_severe(self):
        res = calculate_wind_risk(35.0, 40001)
        assert res.base_risk == RiskLevel.HIGH
        assert res.effective_risk == RiskLevel.SEVERE
        assert res.load_override_applied is True

        res_44 = calculate_wind_risk(44.9, 45000)
        assert res_44.effective_risk == RiskLevel.SEVERE
        assert res_44.load_override_applied is True

    def test_wind_at_45_light_load_is_severe(self):
        res = calculate_wind_risk(45.0, 30000)  # boundary: <= 30,000 does not trigger
        assert res.effective_risk == RiskLevel.SEVERE
        assert res.load_override_applied is False

    def test_wind_45_to_54_load_over_30000_escalates_to_no_travel(self):
        res = calculate_wind_risk(45.0, 30001)
        assert res.base_risk == RiskLevel.SEVERE
        assert res.effective_risk == RiskLevel.NO_TRAVEL
        assert res.load_override_applied is True

        res_54 = calculate_wind_risk(54.0, 35000)
        assert res_54.effective_risk == RiskLevel.NO_TRAVEL
        assert res_54.load_override_applied is True

    def test_wind_at_55_is_no_travel_for_every_load(self):
        for weight in (1000, 15000, 30000, 45000, 80000):
            res = calculate_wind_risk(55.0, weight)
            assert res.effective_risk == RiskLevel.NO_TRAVEL


class TestRainRiskBoundaries:
    @pytest.mark.parametrize(
        ("rain", "expected"),
        [
            (0.0, RiskLevel.LOW),
            (0.09, RiskLevel.LOW),
            (0.10, RiskLevel.MODERATE),
            (0.24, RiskLevel.MODERATE),
            (0.25, RiskLevel.HIGH),
            (0.49, RiskLevel.HIGH),
            (0.50, RiskLevel.SEVERE),
            (1.00, RiskLevel.SEVERE),
            (1.01, RiskLevel.NO_TRAVEL),
        ],
    )
    def test_rain_boundaries(self, rain, expected):
        assert calculate_rain_risk(rain) == expected


class TestSnowRiskBoundaries:
    @pytest.mark.parametrize(
        ("snow", "expected"),
        [
            (0.0, RiskLevel.LOW),
            (0.49, RiskLevel.LOW),
            (0.5, RiskLevel.MODERATE),
            (0.99, RiskLevel.MODERATE),
            (1.0, RiskLevel.HIGH),
            (1.99, RiskLevel.HIGH),
            (2.0, RiskLevel.SEVERE),
            (3.0, RiskLevel.SEVERE),
            (3.01, RiskLevel.NO_TRAVEL),
        ],
    )
    def test_snow_boundaries(self, snow, expected):
        assert calculate_snow_risk(snow) == expected


class TestCombinedCheckpointRiskAndSummary:
    def test_combined_takes_highest_individual_risk(self):
        res = calculate_checkpoint_risk(
            wind_speed_mph=20.0,  # Low (1)
            rain_in_hr=0.30,      # High (3)
            snow_in_hr=2.5,       # Severe (4)
            load_weight_lbs=25000,
        )
        assert res.wind_risk == RiskLevel.LOW
        assert res.rain_risk == RiskLevel.HIGH
        assert res.snow_risk == RiskLevel.SEVERE
        assert res.combined_risk == RiskLevel.SEVERE
        assert res.combined_risk_score == 4
        assert res.weather_available is True

    def test_missing_weather_never_defaults_to_low(self):
        res = calculate_checkpoint_risk(
            wind_speed_mph=None,
            rain_in_hr=None,
            snow_in_hr=None,
            load_weight_lbs=35000,
        )
        assert res.combined_risk == RiskLevel.UNKNOWN
        assert res.combined_risk_score is None
        assert res.weather_available is False

    def test_midpoint_voronoi_spans_sum_to_total_miles(self):
        spans = compute_checkpoint_mile_spans([0.0, 25.0, 50.0, 60.0], 60.0)
        assert spans == pytest.approx([12.5, 25.0, 17.5, 5.0])
        assert sum(spans) == pytest.approx(60.0)

    def test_route_summary_tracks_unavailable_weather_coverage(self):
        checkpoints = [
            {"distance_miles": 0.0, "combined_risk": "Low", "combined_risk_score": 1},
            {"distance_miles": 25.0, "combined_risk": "Unknown", "combined_risk_score": None},
            {"distance_miles": 50.0, "combined_risk": "High", "combined_risk_score": 3},
        ]
        summary = summarize_route_risk(checkpoints, total_distance_miles=50.0, duration_seconds=3600)
        assert summary["low_risk_miles"] == pytest.approx(12.5)
        assert summary["unavailable_weather_miles"] == pytest.approx(25.0)
        assert summary["high_risk_miles"] == pytest.approx(12.5)
        assert summary["weather_coverage_miles"] == pytest.approx(25.0)
        assert summary["weather_coverage_pct"] == pytest.approx(50.0)
        assert summary["average_risk_score"] == pytest.approx(2.0)
