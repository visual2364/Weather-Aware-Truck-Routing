"""Unit tests for the lexicographical route recommendation engine."""

from recommendations.engine import recommend_routes


def _make_route(
    route_id: str,
    name: str,
    severe: float = 0.0,
    high: float = 0.0,
    no_travel: float = 0.0,
    no_travel_cp: int = 0,
    avg: float = 1.0,
    duration: float = 3600.0,
):
    return {
        "id": route_id,
        "name": name,
        "summary": {
            "severe_risk_miles": severe,
            "high_risk_miles": high,
            "no_travel_miles": no_travel,
            "no_travel_checkpoints": no_travel_cp,
            "has_no_travel": no_travel > 0 or no_travel_cp > 0,
            "average_risk_score": avg,
            "duration_seconds": duration,
        },
    }


class TestRouteRecommendationPriority:
    def test_fewer_severe_miles_wins_even_if_longer(self):
        r1 = _make_route("r1", "Route A", severe=25.0, high=0.0, avg=1.5, duration=3000)
        r2 = _make_route("r2", "Route B", severe=0.0, high=50.0, avg=2.5, duration=7200)
        rec = recommend_routes([r1, r2])
        assert rec["has_safe_route"] is True
        assert rec["recommended_route_id"] == "r2"

    def test_equal_severe_fewer_high_risk_miles_wins(self):
        r1 = _make_route("r1", "Route A", severe=10.0, high=30.0, avg=1.5, duration=3000)
        r2 = _make_route("r2", "Route B", severe=10.0, high=10.0, avg=2.8, duration=6000)
        rec = recommend_routes([r1, r2])
        assert rec["recommended_route_id"] == "r2"

    def test_equal_severe_and_high_lower_average_risk_wins(self):
        r1 = _make_route("r1", "Route A", severe=0.0, high=10.0, avg=2.1, duration=3000)
        r2 = _make_route("r2", "Route B", severe=0.0, high=10.0, avg=1.4, duration=5000)
        rec = recommend_routes([r1, r2])
        assert rec["recommended_route_id"] == "r2"

    def test_equal_risk_shorter_travel_time_wins(self):
        r1 = _make_route("r1", "Route A", severe=0.0, high=10.0, avg=1.5, duration=5400)
        r2 = _make_route("r2", "Route B", severe=0.0, high=10.0, avg=1.5, duration=4200)
        rec = recommend_routes([r1, r2])
        assert rec["recommended_route_id"] == "r2"

    def test_no_travel_route_never_recommended_when_safe_route_exists(self):
        unsafe = _make_route(
            "r1", "Route A", severe=0.0, high=0.0, no_travel=10.0, no_travel_cp=1, avg=1.2, duration=1800
        )
        safe = _make_route("r2", "Route B", severe=20.0, high=30.0, avg=2.9, duration=7200)
        rec = recommend_routes([unsafe, safe])
        assert rec["has_safe_route"] is True
        assert rec["recommended_route_id"] == "r2"
        assert unsafe["recommendation_status"] == "Unsafe / Not Recommended"

    def test_all_routes_unsafe_returns_no_safe_route(self):
        u1 = _make_route("r1", "Route A", no_travel=30.0, no_travel_cp=2, avg=3.5, duration=3600)
        u2 = _make_route("r2", "Route B", no_travel=10.0, no_travel_cp=1, avg=3.0, duration=4500)
        rec = recommend_routes([u1, u2])
        assert rec["has_safe_route"] is False
        assert rec["recommended_route_id"] is None
        assert rec["least_risk_route_id"] == "r2"
        assert "No Safe Route Found" in rec["headline"]
        assert u1["is_recommended"] is False
        assert u2["is_recommended"] is False
