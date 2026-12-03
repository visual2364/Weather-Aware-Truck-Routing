"""API integration and edge-case tests for routing endpoints."""

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import pytest
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from routing.client import RoutingProviderError, geocode_autocomplete, geocode_search_single


@pytest.mark.django_db
class TestRoutingAPI:
    def setup_method(self):
        cache.clear()
        self.client = APIClient()
        tomorrow = (datetime.now(timezone.utc) + timedelta(days=1)).date().isoformat()
        self.valid_payload = {
            "origin": {"label": "Denver, CO, USA", "lat": 39.7392, "lon": -104.9903},
            "destination": {"label": "Cheyenne, WY, USA", "lat": 41.1400, "lon": -104.8202},
            "departure_date": tomorrow,
            "departure_time": "10:00",
            "timezone": "UTC",
            "load_weight_lbs": 35000,
            "checkpoint_interval_miles": 25,
            "demo_mode": False,
        }

    def test_health_endpoint(self):
        resp = self.client.get("/api/health/")
        assert resp.status_code == 200
        assert resp.data["status"] == "ok"
        assert "openrouteservice" in resp.data["apis"]
        assert "open_meteo" in resp.data["apis"]

    @override_settings(ORS_API_KEY="")
    def test_missing_api_key_returns_503_for_live_mode(self):
        resp = self.client.post("/api/routes/analyze/", self.valid_payload, format="json")
        assert resp.status_code == 503
        assert resp.data["code"] == "ORS_API_KEY_MISSING"

    def test_past_departure_date_rejected(self):
        payload = {**self.valid_payload, "departure_date": "2020-01-01"}
        resp = self.client.post("/api/routes/analyze/", payload, format="json")
        assert resp.status_code == 400
        assert resp.data["code"] == "VALIDATION_ERROR"

    def test_negative_load_weight_rejected(self):
        payload = {**self.valid_payload, "load_weight_lbs": -500}
        resp = self.client.post("/api/routes/analyze/", payload, format="json")
        assert resp.status_code == 400

    def test_same_origin_and_destination_rejected(self):
        payload = {
            **self.valid_payload,
            "destination": dict(self.valid_payload["origin"]),
        }
        resp = self.client.post("/api/routes/analyze/", payload, format="json")
        assert resp.status_code == 400

    @override_settings(ORS_API_KEY="test-key")
    def test_routing_api_failure_handled_gracefully(self):
        with patch(
            "routing.views.fetch_truck_routes",
            side_effect=RoutingProviderError("Upstream ORS timeout", status_code=504),
        ):
            resp = self.client.post("/api/routes/analyze/", self.valid_payload, format="json")
        assert resp.status_code == 504
        assert resp.data["code"] == "ROUTING_PROVIDER_ERROR"

    @override_settings(ORS_API_KEY="test-key")
    def test_single_route_and_missing_weather_handled_gracefully(self):
        mock_routes = [
            {
                "id": "route_1",
                "name": "Route A",
                "distance_miles": 100.0,
                "duration_seconds": 6000,
                "coordinates": [[39.7392, -104.9903], [41.14, -104.8202]],
                "segment_durations": None,
            }
        ]
        with (
            patch(
                "routing.views.fetch_truck_routes",
                return_value=(mock_routes, "Only 1 route available."),
            ),
            patch(
                "weather.client._fetch_open_meteo_batch",
                return_value=({}, "Weather service timeout"),
            ),
        ):
            resp = self.client.post("/api/routes/analyze/", self.valid_payload, format="json")

        assert resp.status_code == 200
        assert len(resp.data["routes"]) == 1
        assert resp.data["routes"][0]["summary"]["highest_observed_risk"] == "Unknown"
        assert resp.data["routes"][0]["summary"]["weather_coverage_pct"] == 0.0
        assert any("Only 1 route available" in n for n in resp.data["notices"])

    def test_demo_mode_full_flow_and_load_override(self):
        payload = {**self.valid_payload, "demo_mode": True, "load_weight_lbs": 35000}
        resp = self.client.post("/api/routes/analyze/", payload, format="json")
        assert resp.status_code == 200
        assert resp.data["is_demo"] is True
        assert len(resp.data["routes"]) == 3
        assert len(resp.data["slider_hours"]) == 49
        assert resp.data["recommendation"]["has_safe_route"] is True
        # Route B should win because Route A gets No Travel override (>30,000 lbs with ~45-48 mph wind)
        assert resp.data["recommendation"]["recommended_route_id"] == "route_2"

    def test_demo_severe_scenario_returns_no_safe_route(self):
        payload = {
            **self.valid_payload,
            "demo_mode": True,
            "demo_severe_scenario": True,
            "load_weight_lbs": 45000,
        }
        resp = self.client.post("/api/routes/analyze/", payload, format="json")
        assert resp.status_code == 200
        assert resp.data["recommendation"]["has_safe_route"] is False
        assert resp.data["recommendation"]["recommended_route_id"] is None

    @override_settings(
        ORS_API_KEY="test-key",
        ORS_GEOCODE_BASE_URL="https://api.heigit.org/pelias/v1",
    )
    def test_geocode_uses_configured_pelias_base_url_and_auth_header(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "features": [
                {
                    "properties": {"label": "Denver, CO, USA", "name": "Denver"},
                    "geometry": {"coordinates": [-104.9903, 39.7392]},
                }
            ]
        }
        with patch("routing.client.requests.get", return_value=mock_resp) as mock_get:
            ac = geocode_autocomplete("Denver")
            single = geocode_search_single("Denver, CO")

        assert len(ac) == 1
        assert single["label"] == "Denver, CO, USA"
        assert mock_get.call_args_list[0].args[0] == "https://api.heigit.org/pelias/v1/autocomplete"
        assert mock_get.call_args_list[0].kwargs["headers"] == {"Authorization": "test-key"}
        assert "api_key" not in mock_get.call_args_list[0].kwargs["params"]
        assert mock_get.call_args_list[1].args[0] == "https://api.heigit.org/pelias/v1/search"
        assert mock_get.call_args_list[1].kwargs["headers"] == {"Authorization": "test-key"}


@pytest.mark.django_db
class TestHistorySavedRoutesAndIsolation:
    def setup_method(self):
        cache.clear()
        self.client = APIClient()
        tomorrow = (datetime.now(timezone.utc) + timedelta(days=1)).date().isoformat()
        self.demo_payload = {
            "origin": {"label": "Denver, CO, USA", "lat": 39.7392, "lon": -104.9903},
            "destination": {"label": "Cheyenne, WY, USA", "lat": 41.1400, "lon": -104.8202},
            "departure_date": tomorrow,
            "departure_time": "10:00",
            "timezone": "UTC",
            "load_weight_lbs": 35000,
            "checkpoint_interval_miles": 25,
            "demo_mode": True,
        }

    def _register_user(self, email: str, name: str):
        resp = self.client.post(
            "/api/auth/register/",
            {
                "full_name": name,
                "email": email,
                "password": "SecureFleet!Password1",
                "confirm_password": "SecureFleet!Password1",
            },
            format="json",
        )
        assert resp.status_code == 201
        return resp.data["access"]

    def test_guest_route_analysis_allowed_and_not_exposed_to_users(self):
        guest_resp = self.client.post("/api/routes/analyze/", self.demo_payload, format="json")
        assert guest_resp.status_code == 200
        assert guest_resp.data["analysis_id"] is None

        access = self._register_user("user1@freight.io", "User One")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        hist = self.client.get("/api/history/")
        assert hist.status_code == 200
        assert hist.data["count"] == 0

    def test_authenticated_history_deduplication_saved_routes_and_stats(self):
        access = self._register_user("user1@freight.io", "User One")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        payload = {**self.demo_payload, "analysis_request_id": "req-uuid-123"}
        r1 = self.client.post("/api/routes/analyze/", payload, format="json")
        r2 = self.client.post("/api/routes/analyze/", payload, format="json")
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r1.data["analysis_id"] == r2.data["analysis_id"]

        analysis_id = r1.data["analysis_id"]
        hist = self.client.get("/api/history/")
        assert hist.data["count"] == 1

        # Save route
        save_resp = self.client.post(
            "/api/saved-routes/",
            {"analysis_id": analysis_id, "title": "Front Range Corridor"},
            format="json",
        )
        assert save_resp.status_code == 201
        saved_id = save_resp.data["saved_route"]["id"]

        # Dashboard stats reflect exact DB counts
        stats = self.client.get("/api/dashboard/stats/")
        assert stats.status_code == 200
        assert stats.data["total_analyses"] == 1
        assert stats.data["total_saved_routes"] == 1
        assert stats.data["demo_analyses_count"] == 1
        assert stats.data["live_analyses_count"] == 0

        # Detail view includes historical snapshot marker
        saved_detail = self.client.get(f"/api/saved-routes/{saved_id}/")
        assert saved_detail.status_code == 200
        assert saved_detail.data["is_historical"] is True
        assert len(saved_detail.data["analysis_result"]["routes"]) == 3

        # Delete saved route keeps history
        del_saved = self.client.delete(f"/api/saved-routes/{saved_id}/")
        assert del_saved.status_code == 200
        assert self.client.get("/api/saved-routes/").data["count"] == 0
        assert self.client.get("/api/history/").data["count"] == 1

        # Clear history
        clear_resp = self.client.delete("/api/history/")
        assert clear_resp.status_code == 200
        assert self.client.get("/api/history/").data["count"] == 0

    def test_cross_user_data_isolation_enforced(self):
        access_a = self._register_user("alpha@freight.io", "Alpha Driver")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_a}")

        a_analysis = self.client.post("/api/routes/analyze/", self.demo_payload, format="json")
        a_analysis_id = a_analysis.data["analysis_id"]
        a_saved = self.client.post(
            "/api/saved-routes/",
            {"analysis_id": a_analysis_id},
            format="json",
        )
        a_saved_id = a_saved.data["saved_route"]["id"]

        # Switch to User B
        self.client.credentials()
        self.client.cookies.clear()
        access_b = self._register_user("bravo@freight.io", "Bravo Driver")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_b}")

        # User B cannot read, bookmark, or delete User A's records
        assert self.client.get(f"/api/history/{a_analysis_id}/").status_code == 404
        assert self.client.delete(f"/api/history/{a_analysis_id}/").status_code == 404
        assert self.client.get(f"/api/saved-routes/{a_saved_id}/").status_code == 404
        assert self.client.delete(f"/api/saved-routes/{a_saved_id}/").status_code == 404
        assert (
            self.client.post(
                "/api/saved-routes/",
                {"analysis_id": a_analysis_id},
                format="json",
            ).status_code
            == 404
        )
