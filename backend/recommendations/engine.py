"""Transparent lexicographical route recommendation engine."""

from typing import Any, Dict, List, Optional, Tuple


def _route_sort_key(route: Dict[str, Any], include_no_travel: bool = False) -> Tuple:
    """
    Lexicographical comparison key in strict priority order:
    1. (If comparing unsafe routes) Fewest No-Travel miles
    2. Fewest Severe-risk miles
    3. Fewest High-risk miles
    4. Lowest average risk score (unavailable treated as +inf so verified routes win)
    5. Shortest estimated travel time (duration_seconds)
    """
    summary = route["summary"]
    avg_score = summary.get("average_risk_score")
    comparable_avg = float(avg_score) if avg_score is not None else float("inf")

    base_tuple = (
        float(summary.get("severe_risk_miles", 0.0)),
        float(summary.get("high_risk_miles", 0.0)),
        comparable_avg,
        float(summary.get("duration_seconds", 0.0)),
    )
    if include_no_travel:
        return (float(summary.get("no_travel_miles", 0.0)),) + base_tuple
    return base_tuple


def _format_duration(seconds: float) -> str:
    total_minutes = int(round(seconds / 60.0))
    hours = total_minutes // 60
    minutes = total_minutes % 60
    if hours == 0:
        return f"{minutes}m"
    return f"{hours}h {minutes}m"


def _build_win_reason(winner: Dict[str, Any], others: List[Dict[str, Any]]) -> str:
    """Explain precisely why the winning route outperformed the alternatives."""
    if not others:
        return (
            f"{winner['name']} is the only available route between the origin and "
            f"destination and has no No-Travel weather conditions."
        )

    w_sum = winner["summary"]
    reasons: List[str] = []

    excluded_no_travel = [o for o in others if o["summary"].get("has_no_travel")]
    safe_others = [o for o in others if not o["summary"].get("has_no_travel")]

    if excluded_no_travel:
        names = ", ".join(o["name"] for o in excluded_no_travel)
        reasons.append(f"avoids No-Travel conditions present on {names}")

    if safe_others:
        max_other_severe = max(o["summary"]["severe_risk_miles"] for o in safe_others)
        max_other_high = max(o["summary"]["high_risk_miles"] for o in safe_others)
        if w_sum["severe_risk_miles"] < max_other_severe and all(
            w_sum["severe_risk_miles"] <= o["summary"]["severe_risk_miles"]
            for o in safe_others
        ):
            reasons.append(
                f"has fewer severe-risk miles ({w_sum['severe_risk_miles']} mi)"
            )
        elif all(
            w_sum["severe_risk_miles"] == o["summary"]["severe_risk_miles"]
            for o in safe_others
        ):
            reasons.append(
                f"matches the lowest severe-risk exposure ({w_sum['severe_risk_miles']} mi)"
            )

        if any(
            o["summary"]["severe_risk_miles"] == w_sum["severe_risk_miles"]
            and w_sum["high_risk_miles"] < o["summary"]["high_risk_miles"]
            for o in safe_others
        ):
            reasons.append(f"fewer high-risk miles ({w_sum['high_risk_miles']} mi)")

        w_avg = w_sum.get("average_risk_score")
        if w_avg is not None and any(
            o["summary"]["severe_risk_miles"] == w_sum["severe_risk_miles"]
            and o["summary"]["high_risk_miles"] == w_sum["high_risk_miles"]
            and o["summary"].get("average_risk_score") is not None
            and w_avg < o["summary"]["average_risk_score"]
            for o in safe_others
        ):
            reasons.append(f"a lower average risk score ({w_avg:.2f})")

        if any(
            o["summary"]["severe_risk_miles"] == w_sum["severe_risk_miles"]
            and o["summary"]["high_risk_miles"] == w_sum["high_risk_miles"]
            and o["summary"].get("average_risk_score") == w_avg
            and w_sum["duration_seconds"] < o["summary"]["duration_seconds"]
            for o in safe_others
        ):
            reasons.append(
                f"a shorter estimated travel time ({_format_duration(w_sum['duration_seconds'])})"
            )

    if not reasons:
        reasons.append(
            "achieves the best overall safety and travel-time balance under the "
            "4-tier priority ranking"
        )

    if len(reasons) == 1:
        joined = reasons[0]
    elif len(reasons) == 2:
        joined = f"{reasons[0]} and {reasons[1]}"
    else:
        joined = ", ".join(reasons[:-1]) + f", and {reasons[-1]}"

    return f"{winner['name']} is recommended because it {joined}."


def recommend_routes(routes: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Evaluate and rank candidate routes using the strict priority hierarchy:
      Safety Rule: Routes with No-Travel conditions cannot be recommended when
      any route without No-Travel conditions exists. If all routes have No-Travel
      conditions, return has_safe_route=False and mark all routes unsafe.

      Priority Order:
      1. Fewest Severe-risk miles
      2. Fewest High-risk miles
      3. Lowest average risk score
      4. Shortest estimated travel time

    Mutates each route's `recommendation` metadata and returns a summary object.
    """
    if not routes:
        return {
            "has_safe_route": False,
            "recommended_route_id": None,
            "least_risk_route_id": None,
            "status": "no_routes",
            "headline": "No routes available for evaluation.",
            "explanation": "No routing paths were returned between the selected locations.",
            "ranking": [],
            "criteria": [
                "Safety Gate: Exclude any route with No-Travel conditions if a safe alternative exists",
                "1. Fewest Severe-risk miles",
                "2. Fewest High-risk miles",
                "3. Lowest average numeric risk score",
                "4. Shortest estimated travel time",
            ],
        }

    safe_routes = [r for r in routes if not r["summary"].get("has_no_travel", False)]
    unsafe_routes = [r for r in routes if r["summary"].get("has_no_travel", False)]

    ranked_safe = sorted(safe_routes, key=lambda r: _route_sort_key(r, include_no_travel=False))
    ranked_unsafe = sorted(unsafe_routes, key=lambda r: _route_sort_key(r, include_no_travel=True))
    ranked_all = ranked_safe + ranked_unsafe

    recommended_id: Optional[str] = None
    least_risk_id: Optional[str] = ranked_all[0]["id"]

    if ranked_safe:
        winner = ranked_safe[0]
        recommended_id = winner["id"]
        others = [r for r in routes if r["id"] != winner["id"]]
        explanation = _build_win_reason(winner, others)
        headline = f"{winner['name']} Recommended"
        status = "safe_route_found"
        has_safe_route = True
    else:
        least_risk = ranked_unsafe[0]
        headline = "No Safe Route Found — Travel Not Advised"
        explanation = (
            f"All {len(routes)} available route(s) encounter No-Travel weather conditions "
            f"(wind >= 55 mph, heavy wind with heavy load, rain > 1.00 in/hr, or snow > 3.0 in/hr). "
            f"No route can be safely recommended. {least_risk['name']} has the least severe exposure "
            f"({least_risk['summary']['no_travel_miles']} No-Travel mi) for reference only and is "
            f"marked UNSAFE / NOT RECOMMENDED."
        )
        status = "no_safe_route"
        has_safe_route = False

    ranking_rows: List[Dict[str, Any]] = []
    for idx, route in enumerate(ranked_all, start=1):
        s = route["summary"]
        is_recommended = route["id"] == recommended_id
        is_unsafe = bool(s.get("has_no_travel", False))
        if is_recommended:
            badge_status = "Recommended"
            reason = explanation
        elif is_unsafe:
            badge_status = "Unsafe / Not Recommended"
            reason = (
                f"Excluded from safe recommendation due to {s['no_travel_checkpoints']} "
                f"No-Travel checkpoint(s) ({s['no_travel_miles']} mi)."
            )
        else:
            badge_status = "Not Recommended"
            winner = ranked_safe[0]
            ws = winner["summary"]
            if s["severe_risk_miles"] > ws["severe_risk_miles"]:
                reason = (
                    f"Higher severe-risk exposure ({s['severe_risk_miles']} mi vs "
                    f"{ws['severe_risk_miles']} mi on {winner['name']})."
                )
            elif s["high_risk_miles"] > ws["high_risk_miles"]:
                reason = (
                    f"Higher high-risk exposure ({s['high_risk_miles']} mi vs "
                    f"{ws['high_risk_miles']} mi on {winner['name']})."
                )
            elif (
                s.get("average_risk_score") is not None
                and ws.get("average_risk_score") is not None
                and s["average_risk_score"] > ws["average_risk_score"]
            ):
                reason = (
                    f"Higher average risk score ({s['average_risk_score']:.2f} vs "
                    f"{ws['average_risk_score']:.2f} on {winner['name']})."
                )
            elif s.get("average_risk_score") is None and ws.get("average_risk_score") is not None:
                reason = "Weather forecast coverage unavailable to verify route safety."
            elif s["duration_seconds"] > ws["duration_seconds"]:
                reason = (
                    f"Longer estimated travel time ({_format_duration(s['duration_seconds'])} vs "
                    f"{_format_duration(ws['duration_seconds'])} on {winner['name']})."
                )
            else:
                reason = f"Ranked behind {winner['name']} on tie-breaking criteria."

        route["rank"] = idx
        route["is_recommended"] = is_recommended
        route["is_safe"] = not is_unsafe
        route["recommendation_status"] = badge_status
        route["recommendation_reason"] = reason

        ranking_rows.append(
            {
                "rank": idx,
                "route_id": route["id"],
                "route_name": route["name"],
                "status": badge_status,
                "is_recommended": is_recommended,
                "is_safe": not is_unsafe,
                "severe_risk_miles": s["severe_risk_miles"],
                "high_risk_miles": s["high_risk_miles"],
                "no_travel_miles": s["no_travel_miles"],
                "average_risk_score": s["average_risk_score"],
                "duration_seconds": s["duration_seconds"],
                "reason": reason,
            }
        )

    return {
        "has_safe_route": has_safe_route,
        "recommended_route_id": recommended_id,
        "least_risk_route_id": least_risk_id,
        "status": status,
        "headline": headline,
        "explanation": explanation,
        "ranking": ranking_rows,
        "criteria": [
            "Safety Gate: Any route with No-Travel conditions is ineligible when a safe route exists",
            "Priority 1: Fewest Severe-risk miles",
            "Priority 2: Fewest High-risk miles",
            "Priority 3: Lowest average numeric risk score",
            "Priority 4: Shortest estimated travel time",
        ],
    }
