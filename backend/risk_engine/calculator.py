"""Pure, framework-independent weather and load-weight risk calculation engine."""

from dataclasses import dataclass
from typing import List, Optional

from .thresholds import (
    LOAD_NO_TRAVEL_WEIGHT_LBS,
    LOAD_SEVERE_WEIGHT_LBS,
    RAIN_HIGH_MIN_IN_HR,
    RAIN_MODERATE_MIN_IN_HR,
    RAIN_SEVERE_MAX_IN_HR,
    RAIN_SEVERE_MIN_IN_HR,
    RISK_SCORES,
    SCORE_TO_RISK,
    SNOW_HIGH_MIN_IN_HR,
    SNOW_MODERATE_MIN_IN_HR,
    SNOW_SEVERE_MAX_IN_HR,
    SNOW_SEVERE_MIN_IN_HR,
    WIND_HIGH_MIN_MPH,
    WIND_MODERATE_MIN_MPH,
    WIND_NO_TRAVEL_MIN_MPH,
    WIND_SEVERE_MIN_MPH,
    RiskLevel,
)


@dataclass(frozen=True)
class WindRiskResult:
    base_risk: RiskLevel
    effective_risk: RiskLevel
    load_override_applied: bool
    load_override_reason: Optional[str]


@dataclass(frozen=True)
class CheckpointRiskResult:
    wind_risk: RiskLevel
    base_wind_risk: RiskLevel
    rain_risk: RiskLevel
    snow_risk: RiskLevel
    combined_risk: RiskLevel
    combined_risk_score: Optional[int]
    load_override_applied: bool
    load_override_reason: Optional[str]
    weather_available: bool
    partial_weather: bool
    missing_metrics: List[str]


def risk_to_score(risk: RiskLevel) -> Optional[int]:
    """Return numeric score (1-5) for known risk levels, or None for Unknown."""
    return RISK_SCORES.get(risk)


def calculate_base_wind_risk(wind_speed_mph: Optional[float]) -> RiskLevel:
    """Classify wind speed (mph) before truck load-weight overrides."""
    if wind_speed_mph is None:
        return RiskLevel.UNKNOWN
    if wind_speed_mph >= WIND_NO_TRAVEL_MIN_MPH:
        return RiskLevel.NO_TRAVEL
    if wind_speed_mph >= WIND_SEVERE_MIN_MPH:
        return RiskLevel.SEVERE
    if wind_speed_mph >= WIND_HIGH_MIN_MPH:
        return RiskLevel.HIGH
    if wind_speed_mph >= WIND_MODERATE_MIN_MPH:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def calculate_wind_risk(
    wind_speed_mph: Optional[float], load_weight_lbs: float
) -> WindRiskResult:
    """
    Calculate wind risk including mandatory truck load-weight overrides:
    - Wind >= 55 mph: No Travel for every truck load.
    - Wind 45–54 mph (< 55) and load > 30,000 lbs: No Travel.
    - Wind 35–44 mph (< 45) and load > 40,000 lbs: Severe.
    """
    base_risk = calculate_base_wind_risk(wind_speed_mph)
    if wind_speed_mph is None:
        return WindRiskResult(
            base_risk=RiskLevel.UNKNOWN,
            effective_risk=RiskLevel.UNKNOWN,
            load_override_applied=False,
            load_override_reason=None,
        )

    if wind_speed_mph >= WIND_NO_TRAVEL_MIN_MPH:
        return WindRiskResult(
            base_risk=base_risk,
            effective_risk=RiskLevel.NO_TRAVEL,
            load_override_applied=False,
            load_override_reason=None,
        )

    if (
        WIND_SEVERE_MIN_MPH <= wind_speed_mph < WIND_NO_TRAVEL_MIN_MPH
        and load_weight_lbs > LOAD_NO_TRAVEL_WEIGHT_LBS
    ):
        return WindRiskResult(
            base_risk=base_risk,
            effective_risk=RiskLevel.NO_TRAVEL,
            load_override_applied=True,
            load_override_reason=(
                f"Wind {wind_speed_mph:.1f} mph with load {load_weight_lbs:,.0f} lbs "
                f"(> 30,000 lbs) escalates risk from Severe to No Travel."
            ),
        )

    if (
        WIND_HIGH_MIN_MPH <= wind_speed_mph < WIND_SEVERE_MIN_MPH
        and load_weight_lbs > LOAD_SEVERE_WEIGHT_LBS
    ):
        return WindRiskResult(
            base_risk=base_risk,
            effective_risk=RiskLevel.SEVERE,
            load_override_applied=True,
            load_override_reason=(
                f"Wind {wind_speed_mph:.1f} mph with load {load_weight_lbs:,.0f} lbs "
                f"(> 40,000 lbs) escalates risk from High to Severe."
            ),
        )

    return WindRiskResult(
        base_risk=base_risk,
        effective_risk=base_risk,
        load_override_applied=False,
        load_override_reason=None,
    )


def calculate_rain_risk(rain_in_hr: Optional[float]) -> RiskLevel:
    """
    Classify rainfall intensity (in/hr):
    - < 0.10: Low
    - 0.10 to < 0.25: Moderate
    - 0.25 to < 0.50: High
    - 0.50 to 1.00: Severe
    - > 1.00: No Travel
    """
    if rain_in_hr is None:
        return RiskLevel.UNKNOWN
    if rain_in_hr > RAIN_SEVERE_MAX_IN_HR:
        return RiskLevel.NO_TRAVEL
    if rain_in_hr >= RAIN_SEVERE_MIN_IN_HR:
        return RiskLevel.SEVERE
    if rain_in_hr >= RAIN_HIGH_MIN_IN_HR:
        return RiskLevel.HIGH
    if rain_in_hr >= RAIN_MODERATE_MIN_IN_HR:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def calculate_snow_risk(snow_in_hr: Optional[float]) -> RiskLevel:
    """
    Classify snowfall intensity (in/hr):
    - < 0.5: Low
    - 0.5 to < 1.0: Moderate
    - 1.0 to < 2.0: High
    - 2.0 to 3.0: Severe
    - > 3.0: No Travel
    """
    if snow_in_hr is None:
        return RiskLevel.UNKNOWN
    if snow_in_hr > SNOW_SEVERE_MAX_IN_HR:
        return RiskLevel.NO_TRAVEL
    if snow_in_hr >= SNOW_SEVERE_MIN_IN_HR:
        return RiskLevel.SEVERE
    if snow_in_hr >= SNOW_HIGH_MIN_IN_HR:
        return RiskLevel.HIGH
    if snow_in_hr >= SNOW_MODERATE_MIN_IN_HR:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def calculate_checkpoint_risk(
    wind_speed_mph: Optional[float],
    rain_in_hr: Optional[float],
    snow_in_hr: Optional[float],
    load_weight_lbs: float,
) -> CheckpointRiskResult:
    """
    Evaluate wind, rain, snow, and load-weight overrides for a single checkpoint.
    Missing metrics are never silently treated as Low risk.
    """
    missing_metrics: List[str] = []
    if wind_speed_mph is None:
        missing_metrics.append("wind_speed_mph")
    if rain_in_hr is None:
        missing_metrics.append("rain_in_hr")
    if snow_in_hr is None:
        missing_metrics.append("snow_in_hr")

    wind_res = calculate_wind_risk(wind_speed_mph, load_weight_lbs)
    rain_risk = calculate_rain_risk(rain_in_hr)
    snow_risk = calculate_snow_risk(snow_in_hr)

    available_scores = [
        score
        for score in (
            risk_to_score(wind_res.effective_risk),
            risk_to_score(rain_risk),
            risk_to_score(snow_risk),
        )
        if score is not None
    ]

    if not available_scores:
        return CheckpointRiskResult(
            wind_risk=wind_res.effective_risk,
            base_wind_risk=wind_res.base_risk,
            rain_risk=rain_risk,
            snow_risk=snow_risk,
            combined_risk=RiskLevel.UNKNOWN,
            combined_risk_score=None,
            load_override_applied=wind_res.load_override_applied,
            load_override_reason=wind_res.load_override_reason,
            weather_available=False,
            partial_weather=False,
            missing_metrics=missing_metrics,
        )

    max_score = max(available_scores)
    combined_risk = SCORE_TO_RISK[max_score]

    return CheckpointRiskResult(
        wind_risk=wind_res.effective_risk,
        base_wind_risk=wind_res.base_risk,
        rain_risk=rain_risk,
        snow_risk=snow_risk,
        combined_risk=combined_risk,
        combined_risk_score=max_score,
        load_override_applied=wind_res.load_override_applied,
        load_override_reason=wind_res.load_override_reason,
        weather_available=True,
        partial_weather=len(missing_metrics) > 0,
        missing_metrics=missing_metrics,
    )
