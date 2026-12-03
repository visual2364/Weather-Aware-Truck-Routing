"""Risk level definitions, numeric mappings, and weather/load thresholds."""

from enum import Enum
from typing import Dict


class RiskLevel(str, Enum):
    LOW = "Low"
    MODERATE = "Moderate"
    HIGH = "High"
    SEVERE = "Severe"
    NO_TRAVEL = "No Travel"
    UNKNOWN = "Unknown"


RISK_SCORES: Dict[RiskLevel, int] = {
    RiskLevel.LOW: 1,
    RiskLevel.MODERATE: 2,
    RiskLevel.HIGH: 3,
    RiskLevel.SEVERE: 4,
    RiskLevel.NO_TRAVEL: 5,
}

SCORE_TO_RISK: Dict[int, RiskLevel] = {score: level for level, score in RISK_SCORES.items()}

# Wind speed thresholds (mph)
WIND_MODERATE_MIN_MPH = 25.0
WIND_HIGH_MIN_MPH = 35.0
WIND_SEVERE_MIN_MPH = 45.0
WIND_NO_TRAVEL_MIN_MPH = 55.0

# Load weight wind-override thresholds (lbs)
LOAD_NO_TRAVEL_WEIGHT_LBS = 30000.0
LOAD_SEVERE_WEIGHT_LBS = 40000.0

# Rainfall intensity thresholds (in/hr)
RAIN_MODERATE_MIN_IN_HR = 0.10
RAIN_HIGH_MIN_IN_HR = 0.25
RAIN_SEVERE_MIN_IN_HR = 0.50
RAIN_SEVERE_MAX_IN_HR = 1.00  # > 1.00 is No Travel

# Snowfall intensity thresholds (in/hr)
SNOW_MODERATE_MIN_IN_HR = 0.5
SNOW_HIGH_MIN_IN_HR = 1.0
SNOW_SEVERE_MIN_IN_HR = 2.0
SNOW_SEVERE_MAX_IN_HR = 3.0  # > 3.0 is No Travel
