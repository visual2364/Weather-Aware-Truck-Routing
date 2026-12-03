"""Open-Meteo weather forecast client with batching, caching, and 0-48h timelines."""

import hashlib
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.conf import settings
from django.core.cache import cache

from risk_engine.calculator import calculate_checkpoint_risk

logger = logging.getLogger(__name__)

MAX_BATCH_COORDS = 40
MAX_MATCH_DELTA_SECONDS = 5400  # 90 minutes tolerance for hourly forecast matching


def _coord_cache_key(lat: float, lon: float) -> str:
    raw = f"open_meteo:{lat:.3f}:{lon:.3f}"
    return "wx_" + hashlib.md5(raw.encode("utf-8")).hexdigest()


def _convert_precip_to_in_hr(value: Optional[float], unit: str) -> Optional[float]:
    if value is None:
        return None
    u = (unit or "").lower().strip()
    if u in ("inch", "inches", "in"):
        return round(float(value), 4)
    if u == "cm":
        return round(float(value) / 2.54, 4)
    # Default Open-Meteo precipitation unit is mm
    return round(float(value) / 25.4, 4)


def _convert_snow_to_in_hr(value: Optional[float], unit: str) -> Optional[float]:
    if value is None:
        return None
    u = (unit or "").lower().strip()
    if u in ("inch", "inches", "in"):
        return round(float(value), 4)
    if u == "mm":
        return round(float(value) / 25.4, 4)
    # Default Open-Meteo snowfall unit is cm
    return round(float(value) / 2.54, 4)


def _convert_wind_to_mph(value: Optional[float], unit: str) -> Optional[float]:
    if value is None:
        return None
    u = (unit or "").lower().strip()
    if u in ("mp/h", "mph"):
        return round(float(value), 2)
    if u in ("m/s", "ms"):
        return round(float(value) * 2.23694, 2)
    if u in ("kn", "knots"):
        return round(float(value) * 1.15078, 2)
    # km/h fallback
    return round(float(value) * 0.621371, 2)


def _parse_hourly_series(payload: Dict[str, Any]) -> Dict[datetime, Dict[str, Optional[float]]]:
    """Parse one Open-Meteo coordinate payload into a {utc_datetime: metrics} lookup."""
    hourly = payload.get("hourly") or {}
    units = payload.get("hourly_units") or {}
    times = hourly.get("time") or []
    winds = hourly.get("wind_speed_10m") or []
    precips = hourly.get("precipitation") or []
    snows = hourly.get("snowfall") or []

    wind_unit = units.get("wind_speed_10m", "mp/h")
    rain_unit = units.get("precipitation", "mm")
    snow_unit = units.get("snowfall", "cm")

    series: Dict[datetime, Dict[str, Optional[float]]] = {}
    for idx, ts_str in enumerate(times):
        try:
            dt = datetime.fromisoformat(ts_str).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
        w_val = winds[idx] if idx < len(winds) else None
        r_val = precips[idx] if idx < len(precips) else None
        s_val = snows[idx] if idx < len(snows) else None

        series[dt] = {
            "wind_speed_mph": _convert_wind_to_mph(w_val, wind_unit),
            "rain_in_hr": _convert_precip_to_in_hr(r_val, rain_unit),
            "snow_in_hr": _convert_snow_to_in_hr(s_val, snow_unit),
        }
    return series


def _fetch_open_meteo_batch(
    coords: List[Tuple[float, float]],
) -> Tuple[Dict[Tuple[float, float], Dict[datetime, Dict[str, Optional[float]]]], Optional[str]]:
    """
    Fetch Open-Meteo 16-day hourly forecasts for a list of rounded (lat, lon) tuples,
    using Django cache to avoid repeated requests for identical coordinates.
    """
    results: Dict[Tuple[float, float], Dict[datetime, Dict[str, Optional[float]]]] = {}
    missing: List[Tuple[float, float]] = []

    for coord in coords:
        cached = cache.get(_coord_cache_key(coord[0], coord[1]))
        if cached is not None:
            results[coord] = cached
        else:
            missing.append(coord)

    error_message: Optional[str] = None
    for i in range(0, len(missing), MAX_BATCH_COORDS):
        chunk = missing[i : i + MAX_BATCH_COORDS]
        params = {
            "latitude": ",".join(f"{c[0]:.3f}" for c in chunk),
            "longitude": ",".join(f"{c[1]:.3f}" for c in chunk),
            "hourly": "wind_speed_10m,precipitation,snowfall",
            "wind_speed_unit": "mph",
            "precipitation_unit": "mm",
            "timezone": "UTC",
            "forecast_days": 16,
        }
        try:
            resp = requests.get(
                settings.OPEN_METEO_BASE_URL,
                params=params,
                timeout=settings.OPEN_METEO_TIMEOUT_SECONDS,
            )
            resp.raise_for_status()
            data = resp.json()
            items = data if isinstance(data, list) else [data]
            if len(items) != len(chunk):
                logger.warning(
                    "Open-Meteo returned %s items for %s coords", len(items), len(chunk)
                )
            for coord, item in zip(chunk, items):
                parsed = _parse_hourly_series(item)
                results[coord] = parsed
                cache.set(
                    _coord_cache_key(coord[0], coord[1]),
                    parsed,
                    timeout=settings.WEATHER_CACHE_TTL_SECONDS,
                )
        except requests.RequestException as exc:
            logger.exception("Open-Meteo request failed: %s", exc)
            error_message = f"Weather service request failed: {exc}"
        except (ValueError, KeyError, TypeError) as exc:
            logger.exception("Open-Meteo response parse error: %s", exc)
            error_message = f"Unexpected response from weather service: {exc}"

    return results, error_message


def _find_closest_forecast(
    series: Dict[datetime, Dict[str, Optional[float]]], target_utc: datetime
) -> Tuple[Optional[datetime], Optional[Dict[str, Optional[float]]]]:
    """Find the forecast hour closest to target_utc within MAX_MATCH_DELTA_SECONDS."""
    if not series:
        return None, None

    best_dt: Optional[datetime] = None
    best_delta = float("inf")
    for dt in series.keys():
        delta = abs((dt - target_utc).total_seconds())
        if delta < best_delta:
            best_delta = delta
            best_dt = dt

    if best_dt is None or best_delta > MAX_MATCH_DELTA_SECONDS:
        return None, None
    return best_dt, series[best_dt]


def enrich_checkpoints_with_weather(
    checkpoints: List[Dict[str, Any]],
    load_weight_lbs: float,
    departure_dt_utc: datetime,
    precomputed_series: Optional[
        Dict[Tuple[float, float], Dict[datetime, Dict[str, Optional[float]]]]
    ] = None,
) -> Optional[str]:
    """
    Attach ETA forecast metrics, risk evaluations, and 0-48h hourly exploration
    data to each checkpoint.
    """
    coord_keys = sorted(
        {(round(float(cp["lat"]), 3), round(float(cp["lon"]), 3)) for cp in checkpoints}
    )

    if precomputed_series is not None:
        series_by_coord = precomputed_series
        weather_error = None
    else:
        series_by_coord, weather_error = _fetch_open_meteo_batch(coord_keys)

    base_hour_utc = departure_dt_utc.replace(minute=0, second=0, microsecond=0)

    for cp in checkpoints:
        coord = (round(float(cp["lat"]), 3), round(float(cp["lon"]), 3))
        series = series_by_coord.get(coord, {})
        eta_utc: datetime = cp["eta_utc"]

        matched_dt, metrics = _find_closest_forecast(series, eta_utc)
        if metrics is None:
            wind = None
            rain = None
            snow = None
            forecast_ts = None
        else:
            wind = metrics.get("wind_speed_mph")
            rain = metrics.get("rain_in_hr")
            snow = metrics.get("snow_in_hr")
            forecast_ts = matched_dt.isoformat() if matched_dt else None

        risk = calculate_checkpoint_risk(
            wind_speed_mph=wind,
            rain_in_hr=rain,
            snow_in_hr=snow,
            load_weight_lbs=load_weight_lbs,
        )

        # Build 0-48h hourly forecast timeline for the interactive Forecast Slider
        slider_timeline: List[Dict[str, Any]] = []
        for offset in range(49):
            slot_dt = base_hour_utc + timedelta(hours=offset)
            slot_metrics = series.get(slot_dt)
            if slot_metrics is None:
                slider_timeline.append(
                    {
                        "offset_hour": offset,
                        "timestamp_iso": slot_dt.isoformat(),
                        "weather_available": False,
                        "wind_speed_mph": None,
                        "rain_in_hr": None,
                        "snow_in_hr": None,
                        "wind_risk": "Unknown",
                        "rain_risk": "Unknown",
                        "snow_risk": "Unknown",
                        "combined_risk": "Unknown",
                        "combined_risk_score": None,
                    }
                )
            else:
                slot_risk = calculate_checkpoint_risk(
                    wind_speed_mph=slot_metrics.get("wind_speed_mph"),
                    rain_in_hr=slot_metrics.get("rain_in_hr"),
                    snow_in_hr=slot_metrics.get("snow_in_hr"),
                    load_weight_lbs=load_weight_lbs,
                )
                slider_timeline.append(
                    {
                        "offset_hour": offset,
                        "timestamp_iso": slot_dt.isoformat(),
                        "weather_available": slot_risk.weather_available,
                        "wind_speed_mph": slot_metrics.get("wind_speed_mph"),
                        "rain_in_hr": slot_metrics.get("rain_in_hr"),
                        "snow_in_hr": slot_metrics.get("snow_in_hr"),
                        "wind_risk": slot_risk.wind_risk.value,
                        "rain_risk": slot_risk.rain_risk.value,
                        "snow_risk": slot_risk.snow_risk.value,
                        "combined_risk": slot_risk.combined_risk.value,
                        "combined_risk_score": slot_risk.combined_risk_score,
                    }
                )

        cp.update(
            {
                "wind_speed_mph": wind,
                "rain_in_hr": rain,
                "snow_in_hr": snow,
                "forecast_timestamp": forecast_ts,
                "weather_available": risk.weather_available,
                "partial_weather": risk.partial_weather,
                "missing_metrics": risk.missing_metrics,
                "wind_risk": risk.wind_risk.value,
                "base_wind_risk": risk.base_wind_risk.value,
                "rain_risk": risk.rain_risk.value,
                "snow_risk": risk.snow_risk.value,
                "combined_risk": risk.combined_risk.value,
                "combined_risk_score": risk.combined_risk_score,
                "load_override_applied": risk.load_override_applied,
                "load_override_reason": risk.load_override_reason,
                "forecast_timeline_48h": slider_timeline,
            }
        )
        # Remove raw Python datetime object before JSON serialization
        cp.pop("eta_utc", None)

    return weather_error
