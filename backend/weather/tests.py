"""Unit tests for checkpoint distance sampling, ETA interpolation, and weather parsing."""

from datetime import datetime, timedelta, timezone

import pytest

from weather.checkpoints import haversine_miles, sample_route_checkpoints
from weather.client import _parse_hourly_series, enrich_checkpoints_with_weather


class TestCheckpointSampling:
    def test_haversine_known_distance(self):
        # Denver to Boulder is ~24-27 miles straight line
        d = haversine_miles(39.7392, -104.9903, 40.0150, -105.2705)
        assert 20.0 < d < 30.0

    def test_samples_every_25_miles_and_includes_origin_destination(self):
        # Straight line north from lat 39.0 to ~40.445 (~100 miles)
        coords = [[39.0, -105.0], [40.447, -105.0]]
        dep = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
        cps = sample_route_checkpoints(
            coordinates=coords,
            total_distance_miles=100.0,
            total_duration_seconds=7200.0,  # 2 hours
            departure_dt_utc=dep,
            interval_miles=25,
        )
        assert [c["distance_miles"] for c in cps] == [0.0, 25.0, 50.0, 75.0, 100.0]
        assert cps[0]["eta_utc"] == dep
        assert cps[2]["eta_utc"] == dep + timedelta(hours=1)
        assert cps[-1]["eta_utc"] == dep + timedelta(hours=2)
        assert cps[0]["is_origin"] is True
        assert cps[-1]["is_destination"] is True


class TestWeatherParsingAndEnrichment:
    def test_parses_open_meteo_units_accurately(self):
        payload = {
            "hourly_units": {
                "wind_speed_10m": "mp/h",
                "precipitation": "mm",
                "snowfall": "cm",
            },
            "hourly": {
                "time": ["2026-12-03T12:00", "2026-12-03T13:00"],
                "wind_speed_10m": [28.0, 46.0],
                "precipitation": [25.4, 0.0],  # 25.4 mm = 1.00 in/hr
                "snowfall": [0.0, 5.08],       # 5.08 cm = 2.00 in/hr
            },
        }
        series = _parse_hourly_series(payload)
        t1 = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
        t2 = datetime(2026, 12, 3, 13, 0, tzinfo=timezone.utc)
        assert series[t1]["wind_speed_mph"] == pytest.approx(28.0)
        assert series[t1]["rain_in_hr"] == pytest.approx(1.0)
        assert series[t2]["snow_in_hr"] == pytest.approx(2.0)

    def test_enrich_matches_closest_eta_and_marks_missing_forecasts_unavailable(self):
        dep = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
        checkpoints = [
            {
                "checkpoint_number": 1,
                "lat": 39.739,
                "lon": -104.990,
                "distance_miles": 0.0,
                "eta_utc": dep,
                "eta_iso": dep.isoformat(),
                "elapsed_seconds": 0,
                "is_origin": True,
                "is_destination": False,
            },
            {
                "checkpoint_number": 2,
                "lat": 39.739,
                "lon": -104.990,
                "distance_miles": 50.0,
                "eta_utc": dep + timedelta(days=20),  # beyond forecast range
                "eta_iso": (dep + timedelta(days=20)).isoformat(),
                "elapsed_seconds": 3600,
                "is_origin": False,
                "is_destination": True,
            },
        ]
        precomputed = {
            (39.739, -104.990): {
                dep: {"wind_speed_mph": 38.0, "rain_in_hr": 0.05, "snow_in_hr": 0.0}
            }
        }
        enrich_checkpoints_with_weather(
            checkpoints,
            load_weight_lbs=45000,
            departure_dt_utc=dep,
            precomputed_series=precomputed,
        )
        assert checkpoints[0]["weather_available"] is True
        assert checkpoints[0]["combined_risk"] == "Severe"  # 38 mph + >40k lbs
        assert checkpoints[0]["load_override_applied"] is True
        assert checkpoints[1]["weather_available"] is False
        assert checkpoints[1]["combined_risk"] == "Unknown"
