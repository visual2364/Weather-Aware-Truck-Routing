"""
Clearly labeled Demo Mode dataset and deterministic simulator for local UI testing
when ORS_API_KEY is unavailable. Never used for live API requests.
"""

import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from weather.checkpoints import haversine_miles

DEMO_LOCATIONS: List[Dict[str, Any]] = [
    {"label": "Denver, CO, USA", "name": "Denver", "region": "Colorado", "country": "USA", "lat": 39.7392, "lon": -104.9903},
    {"label": "Cheyenne, WY, USA", "name": "Cheyenne", "region": "Wyoming", "country": "USA", "lat": 41.1400, "lon": -104.8202},
    {"label": "Salt Lake City, UT, USA", "name": "Salt Lake City", "region": "Utah", "country": "USA", "lat": 40.7608, "lon": -111.8910},
    {"label": "Chicago, IL, USA", "name": "Chicago", "region": "Illinois", "country": "USA", "lat": 41.8781, "lon": -87.6298},
    {"label": "Minneapolis, MN, USA", "name": "Minneapolis", "region": "Minnesota", "country": "USA", "lat": 44.9778, "lon": -93.2650},
    {"label": "Seattle, WA, USA", "name": "Seattle", "region": "Washington", "country": "USA", "lat": 47.6062, "lon": -122.3321},
    {"label": "Portland, OR, USA", "name": "Portland", "region": "Oregon", "country": "USA", "lat": 45.5152, "lon": -122.6784},
    {"label": "Dallas, TX, USA", "name": "Dallas", "region": "Texas", "country": "USA", "lat": 32.7767, "lon": -96.7970},
    {"label": "Oklahoma City, OK, USA", "name": "Oklahoma City", "region": "Oklahoma", "country": "USA", "lat": 35.4676, "lon": -97.5164},
]


def search_demo_locations(query: str) -> List[Dict[str, Any]]:
    q = query.strip().lower()
    if len(q) < 2:
        return DEMO_LOCATIONS[:6]
    matches = [
        loc
        for loc in DEMO_LOCATIONS
        if q in loc["label"].lower() or q in loc["region"].lower()
    ]
    return matches or DEMO_LOCATIONS[:5]


def resolve_demo_location(query: str) -> Optional[Dict[str, Any]]:
    q = query.strip().lower()
    for loc in DEMO_LOCATIONS:
        if q == loc["label"].lower() or q in loc["label"].lower():
            return loc
    return None


def _build_curved_corridor(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    lateral_offset_deg: float,
    steps: int = 36,
) -> List[List[float]]:
    """Build a smooth realistic corridor polyline between two coordinates."""
    d_lat = lat2 - lat1
    d_lon = lon2 - lon1
    length = math.hypot(d_lat, d_lon) or 1.0
    # Perpendicular unit vector
    perp_lat = -d_lon / length
    perp_lon = d_lat / length

    coords: List[List[float]] = []
    for i in range(steps + 1):
        t = i / steps
        arc = math.sin(math.pi * t) * lateral_offset_deg
        wiggle = math.sin(3.0 * math.pi * t) * (lateral_offset_deg * 0.12)
        lat = lat1 + d_lat * t + perp_lat * (arc + wiggle)
        lon = lon1 + d_lon * t + perp_lon * (arc + wiggle)
        coords.append([round(lat, 5), round(lon, 5)])
    return coords


def _polyline_miles(coords: List[List[float]]) -> float:
    total = 0.0
    for i in range(1, len(coords)):
        total += haversine_miles(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1])
    return round(total * 1.12, 2)  # road winding factor


def generate_demo_routes(
    origin_lat: float,
    origin_lon: float,
    dest_lat: float,
    dest_lon: float,
) -> List[Dict[str, Any]]:
    """Generate 3 distinct simulated truck corridors for Demo Mode UI testing."""
    direct_miles = max(12.0, haversine_miles(origin_lat, origin_lon, dest_lat, dest_lon))
    span_deg = math.hypot(dest_lat - origin_lat, dest_lon - origin_lon)
    offset_mag = max(0.08, min(0.65, span_deg * 0.18))

    c_a = _build_curved_corridor(origin_lat, origin_lon, dest_lat, dest_lon, offset_mag * 0.22)
    c_b = _build_curved_corridor(origin_lat, origin_lon, dest_lat, dest_lon, -offset_mag * 0.95)
    c_c = _build_curved_corridor(origin_lat, origin_lon, dest_lat, dest_lon, offset_mag * 1.15)

    dist_a = round(max(direct_miles * 1.08, _polyline_miles(c_a)), 2)
    dist_b = round(dist_a * 1.07, 2)
    dist_c = round(dist_a * 1.14, 2)

    # Average 56-60 mph truck speed
    return [
        {
            "id": "route_1",
            "name": "Route A",
            "distance_miles": dist_a,
            "duration_seconds": round((dist_a / 59.0) * 3600),
            "coordinates": c_a,
            "segment_durations": None,
        },
        {
            "id": "route_2",
            "name": "Route B",
            "distance_miles": dist_b,
            "duration_seconds": round((dist_b / 57.0) * 3600),
            "coordinates": c_b,
            "segment_durations": None,
        },
        {
            "id": "route_3",
            "name": "Route C",
            "distance_miles": dist_c,
            "duration_seconds": round((dist_c / 55.0) * 3600),
            "coordinates": c_c,
            "segment_durations": None,
        },
    ]


def generate_demo_weather_series(
    route_index: int,
    checkpoints: List[Dict[str, Any]],
    departure_dt_utc: datetime,
    severe_demo: bool = False,
) -> Dict[Tuple[float, float], Dict[datetime, Dict[str, Optional[float]]]]:
    """
    Create deterministic simulated hourly weather for Demo Mode so Route A, B, and C
    demonstrate clear risk differentiation, load-weight overrides, and 0-48h evolution.
    """
    base_hour = departure_dt_utc.replace(minute=0, second=0, microsecond=0)
    series_map: Dict[Tuple[float, float], Dict[datetime, Dict[str, Optional[float]]]] = {}

    total_cps = max(1, len(checkpoints))
    for idx, cp in enumerate(checkpoints):
        coord = (round(float(cp["lat"]), 3), round(float(cp["lon"]), 3))
        prog = idx / max(1, total_cps - 1)  # 0.0 -> 1.0 along corridor
        hourly: Dict[datetime, Dict[str, Optional[float]]] = {}

        for h in range(49):
            dt = base_hour + timedelta(hours=h)
            storm_wave = math.exp(-((prog - 0.55) ** 2) / 0.05)
            time_shift = 0.85 + 0.30 * math.sin((h + route_index * 3) / 6.0)

            if severe_demo:
                wind = 48.0 + 14.0 * storm_wave * time_shift
                rain = 0.45 * storm_wave
                snow = 2.4 * storm_wave if route_index == 0 else 1.8 * storm_wave
            elif route_index == 0:
                # Route A: shortest path, crosses severe mountain ridge gusts (46-50 mph)
                # Triggers No Travel if load > 30,000 lbs, or Severe if lighter
                wind = 19.0 + 29.0 * storm_wave * min(1.08, time_shift)
                rain = round(0.12 + 0.30 * storm_wave, 2)
                snow = round(0.2 + 1.15 * storm_wave, 2)
            elif route_index == 1:
                # Route B: moderate-to-low risk balanced bypass (safest recommended)
                wind = 14.0 + 16.0 * storm_wave * time_shift
                rain = round(0.04 + 0.10 * storm_wave, 2)
                snow = round(0.1 * storm_wave, 2)
            else:
                # Route C: longer detour with some high wind gusts (36-41 mph -> Severe >40k lbs)
                wind = 17.0 + 22.0 * storm_wave * time_shift
                rain = round(0.06 + 0.21 * storm_wave, 2)
                snow = round(0.15 + 0.45 * storm_wave, 2)

            hourly[dt] = {
                "wind_speed_mph": round(max(4.0, wind), 1),
                "rain_in_hr": round(max(0.0, rain), 2),
                "snow_in_hr": round(max(0.0, snow), 2),
            }

        series_map[coord] = hourly

    return series_map
