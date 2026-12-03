"""Route geometry checkpoint sampling and ETA interpolation."""

import math
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

EARTH_RADIUS_MILES = 3958.7613


def haversine_miles(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in statute miles between two WGS84 points."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_MILES * c


def _interpolate_coord(
    p1: Tuple[float, float], p2: Tuple[float, float], fraction: float
) -> Tuple[float, float]:
    lat = p1[0] + (p2[0] - p1[0]) * fraction
    lon = p1[1] + (p2[1] - p1[1]) * fraction
    return (round(lat, 6), round(lon, 6))


def _build_cumulative_profile(
    coords: List[Tuple[float, float]],
    total_distance_miles: float,
    total_duration_seconds: float,
    segment_durations: Optional[List[float]] = None,
) -> Tuple[List[float], List[float]]:
    """
    Build cumulative distance (miles) and cumulative duration (seconds) arrays
    aligned with each polyline coordinate vertex.
    """
    n = len(coords)
    raw_cum_dist = [0.0]
    for i in range(1, n):
        d = haversine_miles(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1])
        raw_cum_dist.append(raw_cum_dist[-1] + d)

    raw_total = raw_cum_dist[-1]
    if raw_total > 0 and total_distance_miles > 0:
        scale = total_distance_miles / raw_total
        cum_dist = [d * scale for d in raw_cum_dist]
    else:
        cum_dist = raw_cum_dist

    if segment_durations and len(segment_durations) == n - 1:
        cum_dur = [0.0]
        for dur in segment_durations:
            cum_dur.append(cum_dur[-1] + max(0.0, float(dur)))
        if cum_dur[-1] > 0 and total_duration_seconds > 0:
            dur_scale = total_duration_seconds / cum_dur[-1]
            cum_dur = [t * dur_scale for t in cum_dur]
    else:
        eff_total_dist = cum_dist[-1] if cum_dist[-1] > 0 else 1.0
        cum_dur = [
            (d / eff_total_dist) * total_duration_seconds for d in cum_dist
        ]

    return cum_dist, cum_dur


def sample_route_checkpoints(
    coordinates: List[List[float]],
    total_distance_miles: float,
    total_duration_seconds: float,
    departure_dt_utc: datetime,
    interval_miles: int,
    segment_durations: Optional[List[float]] = None,
) -> List[Dict[str, Any]]:
    """
    Sample checkpoints along the route polyline every `interval_miles` (10, 25, or 50),
    always including the origin (0 mi) and destination (total_distance_miles).

    `coordinates` must be [[lat, lon], ...].
    Returns checkpoint dicts containing coordinates, cumulative miles, and UTC ETA.
    """
    if not coordinates:
        return []

    coords: List[Tuple[float, float]] = [(float(c[0]), float(c[1])) for c in coordinates]
    if len(coords) == 1:
        return [
            {
                "checkpoint_number": 1,
                "lat": coords[0][0],
                "lon": coords[0][1],
                "distance_miles": 0.0,
                "eta_utc": departure_dt_utc,
                "eta_iso": departure_dt_utc.isoformat(),
                "elapsed_seconds": 0,
                "is_origin": True,
                "is_destination": True,
            }
        ]

    cum_dist, cum_dur = _build_cumulative_profile(
        coords, total_distance_miles, total_duration_seconds, segment_durations
    )
    route_miles = cum_dist[-1] if cum_dist[-1] > 0 else total_distance_miles

    targets: List[float] = [0.0]
    current = float(interval_miles)
    while current < route_miles - 0.5:
        targets.append(current)
        current += float(interval_miles)
    if route_miles > 0:
        targets.append(route_miles)

    checkpoints: List[Dict[str, Any]] = []
    seg_idx = 0
    n = len(coords)

    for idx, target_mile in enumerate(targets, start=1):
        while seg_idx < n - 2 and cum_dist[seg_idx + 1] < target_mile:
            seg_idx += 1

        d_start = cum_dist[seg_idx]
        d_end = cum_dist[seg_idx + 1]
        t_start = cum_dur[seg_idx]
        t_end = cum_dur[seg_idx + 1]

        if d_end - d_start > 1e-9:
            frac = max(0.0, min(1.0, (target_mile - d_start) / (d_end - d_start)))
        else:
            frac = 0.0

        lat, lon = _interpolate_coord(coords[seg_idx], coords[seg_idx + 1], frac)
        elapsed_sec = t_start + (t_end - t_start) * frac
        eta_utc = departure_dt_utc + timedelta(seconds=elapsed_sec)

        checkpoints.append(
            {
                "checkpoint_number": idx,
                "lat": lat,
                "lon": lon,
                "distance_miles": round(target_mile, 2),
                "eta_utc": eta_utc,
                "eta_iso": eta_utc.isoformat(),
                "elapsed_seconds": round(elapsed_sec),
                "is_origin": idx == 1,
                "is_destination": idx == len(targets),
            }
        )

    return checkpoints
