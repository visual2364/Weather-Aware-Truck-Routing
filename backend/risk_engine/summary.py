"""Route-level risk aggregation and segment-mile attribution."""

from typing import Any, Dict, List, Optional

from .thresholds import SCORE_TO_RISK, RiskLevel


def compute_checkpoint_mile_spans(
    distances_miles: List[float], total_distance_miles: float
) -> List[float]:
    """
    Assign each checkpoint a non-overlapping segment span in miles using
    midpoint (Voronoi) partitioning along cumulative route distance.

    For sorted checkpoints at d_0 <= d_1 <= ... <= d_{n-1} on [0, total_distance]:
    - Checkpoint 0 owns [0, (d_0 + d_1) / 2]
    - Checkpoint i owns [(d_{i-1} + d_i) / 2, (d_i + d_{i+1}) / 2]
    - Checkpoint n-1 owns [(d_{n-2} + d_{n-1}) / 2, total_distance]

    The sum of all spans equals total_distance_miles with zero double-counting.
    """
    n = len(distances_miles)
    if n == 0:
        return []
    if total_distance_miles <= 0:
        return [0.0] * n
    if n == 1:
        return [round(total_distance_miles, 4)]

    spans: List[float] = []
    for i in range(n):
        left = 0.0 if i == 0 else (distances_miles[i - 1] + distances_miles[i]) / 2.0
        right = (
            total_distance_miles
            if i == n - 1
            else (distances_miles[i] + distances_miles[i + 1]) / 2.0
        )
        spans.append(max(0.0, right - left))
    return spans


def summarize_route_risk(
    checkpoints: List[Dict[str, Any]],
    total_distance_miles: float,
    duration_seconds: float,
) -> Dict[str, Any]:
    """
    Aggregate checkpoint risk levels into route-level risk summary metrics.
    Mutates each checkpoint dict in-place to attach `segment_miles` so callers
    can inspect exact attribution per checkpoint.
    """
    distances = [float(cp["distance_miles"]) for cp in checkpoints]
    spans = compute_checkpoint_mile_spans(distances, total_distance_miles)

    risk_miles: Dict[RiskLevel, float] = {
        RiskLevel.LOW: 0.0,
        RiskLevel.MODERATE: 0.0,
        RiskLevel.HIGH: 0.0,
        RiskLevel.SEVERE: 0.0,
        RiskLevel.NO_TRAVEL: 0.0,
        RiskLevel.UNKNOWN: 0.0,
    }

    available_scores: List[int] = []
    severe_checkpoints = 0
    no_travel_checkpoints = 0
    available_checkpoints = 0
    load_override_count = 0

    for cp, span in zip(checkpoints, spans):
        cp["segment_miles"] = round(span, 2)
        risk_str = cp.get("combined_risk", RiskLevel.UNKNOWN.value)
        try:
            risk_level = RiskLevel(risk_str)
        except ValueError:
            risk_level = RiskLevel.UNKNOWN

        risk_miles[risk_level] += span

        score: Optional[int] = cp.get("combined_risk_score")
        if score is not None and risk_level != RiskLevel.UNKNOWN:
            available_scores.append(score)
            available_checkpoints += 1

        if risk_level == RiskLevel.SEVERE:
            severe_checkpoints += 1
        elif risk_level == RiskLevel.NO_TRAVEL:
            no_travel_checkpoints += 1

        if cp.get("load_override_applied"):
            load_override_count += 1

    weather_coverage_miles = total_distance_miles - risk_miles[RiskLevel.UNKNOWN]
    weather_coverage_pct = (
        round((weather_coverage_miles / total_distance_miles) * 100.0, 1)
        if total_distance_miles > 0
        else 0.0
    )

    if available_scores:
        avg_score: Optional[float] = round(
            sum(available_scores) / len(available_scores), 2
        )
        highest_observed = SCORE_TO_RISK[max(available_scores)].value
    else:
        avg_score = None
        highest_observed = RiskLevel.UNKNOWN.value

    return {
        "total_distance_miles": round(total_distance_miles, 2),
        "duration_seconds": round(duration_seconds),
        "duration_minutes": round(duration_seconds / 60.0, 1),
        "checkpoint_count": len(checkpoints),
        "available_weather_checkpoints": available_checkpoints,
        "unavailable_weather_checkpoints": len(checkpoints) - available_checkpoints,
        "low_risk_miles": round(risk_miles[RiskLevel.LOW], 2),
        "moderate_risk_miles": round(risk_miles[RiskLevel.MODERATE], 2),
        "high_risk_miles": round(risk_miles[RiskLevel.HIGH], 2),
        "severe_risk_miles": round(risk_miles[RiskLevel.SEVERE], 2),
        "no_travel_miles": round(risk_miles[RiskLevel.NO_TRAVEL], 2),
        "unavailable_weather_miles": round(risk_miles[RiskLevel.UNKNOWN], 2),
        "weather_coverage_miles": round(max(0.0, weather_coverage_miles), 2),
        "weather_coverage_pct": max(0.0, min(100.0, weather_coverage_pct)),
        "average_risk_score": avg_score,
        "highest_observed_risk": highest_observed,
        "severe_checkpoints": severe_checkpoints,
        "no_travel_checkpoints": no_travel_checkpoints,
        "load_override_count": load_override_count,
        "has_no_travel": no_travel_checkpoints > 0 or risk_miles[RiskLevel.NO_TRAVEL] > 0,
        "segment_attribution_method": (
            "Midpoint Voronoi partitioning along cumulative route miles: each checkpoint "
            "represents the span from halfway to the previous checkpoint to halfway to "
            "the next checkpoint, ensuring total attributed miles equal total route miles "
            "without double counting."
        ),
    }
