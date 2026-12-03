"""OpenRouteService client for truck routing and geocoding."""

import hashlib
import logging
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

METERS_TO_MILES = 0.000621371192


class MissingApiKeyError(Exception):
    """Raised when ORS_API_KEY is not configured."""


class RoutingProviderError(Exception):
    """Raised when OpenRouteService fails or returns an invalid response."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _geocode_cache_key(prefix: str, query: str) -> str:
    digest = hashlib.md5(query.lower().strip().encode("utf-8")).hexdigest()
    return f"ors_{prefix}_{digest}"


def _parse_ors_features(features: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    for feat in features:
        props = feat.get("properties") or {}
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates") or []
        if len(coords) < 2:
            continue
        results.append(
            {
                "label": props.get("label") or props.get("name") or "Unknown location",
                "name": props.get("name") or props.get("label") or "",
                "region": props.get("region") or props.get("region_a") or "",
                "country": props.get("country") or "",
                "lon": float(coords[0]),
                "lat": float(coords[1]),
            }
        )
    return results


def geocode_autocomplete(query: str, size: int = 6) -> List[Dict[str, Any]]:
    """Query OpenRouteService Pelias autocomplete endpoint."""
    api_key = settings.ORS_API_KEY
    if not api_key:
        raise MissingApiKeyError(
            "OpenRouteService API key (ORS_API_KEY) is not configured. "
            "Add ORS_API_KEY to your environment to enable live location search, "
            "or enable Demo Mode for local UI testing."
        )

    cleaned = query.strip()
    if len(cleaned) < 2:
        return []

    cache_key = _geocode_cache_key("ac", f"{cleaned}:{size}")
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    url = f"{settings.ORS_GEOCODE_BASE_URL}/autocomplete"
    try:
        resp = requests.get(
            url,
            headers={"Authorization": api_key},
            params={"text": cleaned, "size": size},
            timeout=settings.ORS_TIMEOUT_SECONDS,
        )
        if resp.status_code in (401, 403):
            raise RoutingProviderError(
                "OpenRouteService rejected the configured ORS_API_KEY (unauthorized).",
                status_code=502,
            )
        if resp.status_code == 429:
            raise RoutingProviderError(
                "OpenRouteService rate limit exceeded. Please wait a moment and retry.",
                status_code=429,
            )
        resp.raise_for_status()
        data = resp.json()
        parsed = _parse_ors_features(data.get("features") or [])
        cache.set(cache_key, parsed, timeout=settings.GEOCODE_CACHE_TTL_SECONDS)
        return parsed
    except requests.Timeout as exc:
        raise RoutingProviderError(
            "Location search timed out while contacting OpenRouteService.",
            status_code=504,
        ) from exc
    except requests.RequestException as exc:
        logger.exception("ORS geocode autocomplete error: %s", type(exc).__name__)
        raise RoutingProviderError(
            "Unable to reach OpenRouteService geocoding API.",
            status_code=502,
        ) from exc


def geocode_search_single(query: str) -> Dict[str, Any]:
    """Resolve a free-text place name to coordinates via Pelias /search."""
    api_key = settings.ORS_API_KEY
    if not api_key:
        raise MissingApiKeyError(
            "OpenRouteService API key (ORS_API_KEY) is not configured."
        )

    cache_key = _geocode_cache_key("single", query)
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    url = f"{settings.ORS_GEOCODE_BASE_URL}/search"
    try:
        resp = requests.get(
            url,
            headers={"Authorization": api_key},
            params={"text": query.strip(), "size": 1},
            timeout=settings.ORS_TIMEOUT_SECONDS,
        )
        if resp.status_code in (401, 403):
            raise RoutingProviderError(
                "OpenRouteService rejected the configured ORS_API_KEY (unauthorized).",
                status_code=502,
            )
        if resp.status_code == 429:
            raise RoutingProviderError(
                "OpenRouteService rate limit exceeded. Please wait a moment and retry.",
                status_code=429,
            )
        resp.raise_for_status()
        parsed = _parse_ors_features(resp.json().get("features") or [])
        if not parsed:
            raise RoutingProviderError(
                f"Could not find geographic coordinates for '{query}'. Please select a valid location.",
                status_code=400,
            )
        cache.set(cache_key, parsed[0], timeout=settings.GEOCODE_CACHE_TTL_SECONDS)
        return parsed[0]
    except requests.Timeout as exc:
        raise RoutingProviderError(
            "Geocoding request timed out while contacting OpenRouteService.",
            status_code=504,
        ) from exc
    except requests.RequestException as exc:
        logger.exception("ORS geocode search error: %s", type(exc).__name__)
        raise RoutingProviderError(
            "Geocoding request failed while contacting OpenRouteService.",
            status_code=502,
        ) from exc


def _extract_segment_durations(
    feature: Dict[str, Any], coord_count: int
) -> Optional[List[float]]:
    """
    Derive per-edge durations aligned with polyline vertices from ORS step durations
    when available, so ETA reflects highway vs local speed changes along the route.
    """
    props = feature.get("properties") or {}
    segments = props.get("segments") or []
    if not segments or coord_count < 2:
        return None

    edge_durations = [0.0] * (coord_count - 1)
    assigned_any = False
    for seg in segments:
        for step in seg.get("steps") or []:
            wp = step.get("way_points") or []
            step_dur = float(step.get("duration") or 0.0)
            if len(wp) == 2:
                start_idx, end_idx = int(wp[0]), int(wp[1])
                span_edges = end_idx - start_idx
                if span_edges > 0 and 0 <= start_idx and end_idx < coord_count:
                    per_edge = step_dur / span_edges
                    for edge_i in range(start_idx, end_idx):
                        edge_durations[edge_i] = per_edge
                    assigned_any = True

    if not assigned_any or sum(edge_durations) <= 0:
        return None
    return edge_durations


def _convert_ors_directions(data: Dict[str, Any]) -> List[Dict[str, Any]]:
    features = data.get("features") or []
    routes: List[Dict[str, Any]] = []
    labels = ["Route A", "Route B", "Route C"]

    for idx, feat in enumerate(features[:3]):
        geom = feat.get("geometry") or {}
        raw_coords = geom.get("coordinates") or []
        if len(raw_coords) < 2:
            continue

        # Convert GeoJSON [lon, lat] -> Leaflet [lat, lon]
        lat_lon_coords = [[float(pt[1]), float(pt[0])] for pt in raw_coords]
        props = feat.get("properties") or {}
        summary = props.get("summary") or {}

        distance_meters = float(summary.get("distance") or 0.0)
        duration_seconds = float(summary.get("duration") or 0.0)
        distance_miles = round(distance_meters * METERS_TO_MILES, 2)

        segment_durations = _extract_segment_durations(feat, len(lat_lon_coords))

        routes.append(
            {
                "id": f"route_{idx + 1}",
                "name": labels[idx] if idx < len(labels) else f"Route {idx + 1}",
                "distance_miles": distance_miles,
                "duration_seconds": round(duration_seconds),
                "coordinates": lat_lon_coords,
                "segment_durations": segment_durations,
            }
        )

    return routes


def fetch_truck_routes(
    origin_lat: float,
    origin_lon: float,
    dest_lat: float,
    dest_lon: float,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    """
    Request up to 3 alternative heavy-goods-vehicle (driving-hgv) routes from
    OpenRouteService. Falls back cleanly to single-route request if ORS rejects
    alternative_routes (e.g. corridor exceeds ORS alternative-route distance limit).
    """
    api_key = settings.ORS_API_KEY
    if not api_key:
        raise MissingApiKeyError(
            "OpenRouteService API key (ORS_API_KEY) is not configured. "
            "Configure ORS_API_KEY on the backend or switch to Demo Mode for local UI testing."
        )

    url = f"{settings.ORS_BASE_URL}/v2/directions/driving-hgv/geojson"
    headers = {
        "Authorization": api_key,
        "Content-Type": "application/json",
    }
    base_payload = {
        "coordinates": [[origin_lon, origin_lat], [dest_lon, dest_lat]],
        "instructions": True,
    }
    alt_payload = {
        **base_payload,
        "alternative_routes": {
            "target_count": 3,
            "share_factor": 0.6,
            "weight_factor": 1.4,
        },
    }

    note: Optional[str] = None
    try:
        resp = requests.post(
            url,
            json=alt_payload,
            headers=headers,
            timeout=settings.ORS_TIMEOUT_SECONDS,
        )
        if resp.status_code in (401, 403):
            raise RoutingProviderError(
                "OpenRouteService rejected the configured ORS_API_KEY (unauthorized).",
                status_code=502,
            )
        if resp.status_code == 429:
            raise RoutingProviderError(
                "OpenRouteService rate limit exceeded. Please retry shortly.",
                status_code=429,
            )

        # ORS returns 400 when alternative_routes is unsupported for long routes (>100km on public tier)
        if resp.status_code == 400:
            logger.info(
                "ORS alternative_routes rejected (%s); retrying primary truck route only.",
                resp.text[:250],
            )
            resp = requests.post(
                url,
                json=base_payload,
                headers=headers,
                timeout=settings.ORS_TIMEOUT_SECONDS,
            )
            note = (
                "Alternative routes were unavailable from OpenRouteService for this "
                "corridor (OpenRouteService restricts alternative-route generation on "
                "longer routes). Showing the primary HGV truck route."
            )

        if resp.status_code >= 400:
            detail = ""
            try:
                err_json = resp.json()
                detail = err_json.get("error", {}).get("message") or resp.text[:200]
            except ValueError:
                detail = resp.text[:200]
            raise RoutingProviderError(
                f"OpenRouteService routing failed: {detail}",
                status_code=502 if resp.status_code >= 500 else 400,
            )

        routes = _convert_ors_directions(resp.json())
        if not routes:
            raise RoutingProviderError(
                "OpenRouteService did not return any drivable truck routes between these locations.",
                status_code=404,
            )

        if len(routes) < 3 and note is None:
            note = (
                f"OpenRouteService returned {len(routes)} available route(s) for this "
                f"origin and destination (fewer than 3 viable alternatives exist)."
            )

        return routes, note

    except requests.Timeout as exc:
        raise RoutingProviderError(
            "Routing request timed out while contacting OpenRouteService.",
            status_code=504,
        ) from exc
    except requests.RequestException as exc:
        logger.exception("ORS directions request failed: %s", type(exc).__name__)
        raise RoutingProviderError(
            "Unable to reach OpenRouteService directions API.",
            status_code=502,
        ) from exc
