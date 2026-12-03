"""DRF input validation and persistence serializers for routing, history, and saved routes."""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from rest_framework import serializers

from weather.checkpoints import haversine_miles

from .models import RouteAnalysisRecord, SavedRoute


class LocationInputSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=255, required=True, allow_blank=False)
    lat = serializers.FloatField(required=False, allow_null=True, min_value=-90.0, max_value=90.0)
    lon = serializers.FloatField(required=False, allow_null=True, min_value=-180.0, max_value=180.0)


class AnalyzeRoutesRequestSerializer(serializers.Serializer):
    origin = LocationInputSerializer(required=True)
    destination = LocationInputSerializer(required=True)
    departure_date = serializers.DateField(required=True)
    departure_time = serializers.TimeField(
        required=True, format="%H:%M", input_formats=["%H:%M", "%H:%M:%S"]
    )
    timezone = serializers.CharField(required=False, default="UTC", max_length=64)
    load_weight_lbs = serializers.FloatField(required=True, min_value=1.0, max_value=200000.0)
    checkpoint_interval_miles = serializers.ChoiceField(choices=[10, 25, 50], required=True)
    demo_mode = serializers.BooleanField(required=False, default=False)
    demo_severe_scenario = serializers.BooleanField(required=False, default=False)
    analysis_request_id = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=64
    )

    def validate_timezone(self, value: str) -> str:
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError as exc:
            raise serializers.ValidationError(f"Invalid IANA timezone: '{value}'.") from exc
        return value

    def validate(self, attrs):
        tz = ZoneInfo(attrs.get("timezone", "UTC"))
        dep_local = datetime.combine(attrs["departure_date"], attrs["departure_time"], tzinfo=tz)
        dep_utc = dep_local.astimezone(timezone.utc)

        # Allow a 15-minute grace window for clock skew / selecting "now"
        now_utc = datetime.now(timezone.utc)
        if dep_utc < now_utc - timedelta(minutes=15):
            raise serializers.ValidationError(
                {
                    "departure_date": (
                        "Departure date and time cannot be in the past. "
                        "Please select a current or future departure window."
                    )
                }
            )

        origin = attrs["origin"]
        dest = attrs["destination"]
        if (
            origin.get("lat") is not None
            and origin.get("lon") is not None
            and dest.get("lat") is not None
            and dest.get("lon") is not None
        ):
            dist = haversine_miles(origin["lat"], origin["lon"], dest["lat"], dest["lon"])
            if dist < 0.25:
                raise serializers.ValidationError(
                    {"destination": "Origin and destination must be different locations."}
                )
        elif origin["label"].strip().lower() == dest["label"].strip().lower():
            raise serializers.ValidationError(
                {"destination": "Origin and destination cannot be the same location."}
            )

        attrs["departure_dt_utc"] = dep_utc
        attrs["departure_dt_local"] = dep_local
        return attrs


class RouteHistorySummarySerializer(serializers.ModelSerializer):
    is_saved = serializers.SerializerMethodField()

    class Meta:
        model = RouteAnalysisRecord
        fields = [
            "id",
            "created_at",
            "origin_label",
            "destination_label",
            "origin_coordinates",
            "destination_coordinates",
            "departure_iso",
            "load_weight_lbs",
            "checkpoint_interval_miles",
            "is_demo_mode",
            "routes_returned",
            "has_safe_route",
            "recommended_route_id",
            "recommended_route_name",
            "route_distance_miles",
            "estimated_duration_seconds",
            "average_risk_score",
            "highest_weather_risk",
            "severe_risk_miles",
            "high_risk_miles",
            "no_travel_miles",
            "forecast_coverage_pct",
            "data_source_routing",
            "data_source_weather",
            "is_saved",
        ]

    def get_is_saved(self, obj: RouteAnalysisRecord) -> bool:
        user = self.context.get("user")
        if user is None or not user.is_authenticated:
            return False
        if hasattr(obj, "prefetched_saved_count"):
            return obj.prefetched_saved_count > 0
        return obj.saved_entries.filter(user=user).exists()


class RouteHistoryDetailSerializer(RouteHistorySummarySerializer):
    is_historical = serializers.SerializerMethodField()

    class Meta(RouteHistorySummarySerializer.Meta):
        fields = RouteHistorySummarySerializer.Meta.fields + [
            "analysis_result",
            "is_historical",
        ]

    def get_is_historical(self, obj: RouteAnalysisRecord) -> bool:
        return True


class SavedRouteSummarySerializer(serializers.ModelSerializer):
    analysis_id = serializers.IntegerField(source="analysis.id", read_only=True)
    analyzed_at = serializers.DateTimeField(source="analysis.created_at", read_only=True)
    origin_label = serializers.CharField(source="analysis.origin_label", read_only=True)
    destination_label = serializers.CharField(source="analysis.destination_label", read_only=True)
    origin_coordinates = serializers.JSONField(
        source="analysis.origin_coordinates", read_only=True
    )
    destination_coordinates = serializers.JSONField(
        source="analysis.destination_coordinates", read_only=True
    )
    departure_iso = serializers.CharField(source="analysis.departure_iso", read_only=True)
    load_weight_lbs = serializers.FloatField(source="analysis.load_weight_lbs", read_only=True)
    checkpoint_interval_miles = serializers.IntegerField(
        source="analysis.checkpoint_interval_miles", read_only=True
    )
    is_demo_mode = serializers.BooleanField(source="analysis.is_demo_mode", read_only=True)
    has_safe_route = serializers.BooleanField(source="analysis.has_safe_route", read_only=True)
    recommended_route_name = serializers.CharField(
        source="analysis.recommended_route_name", read_only=True
    )
    route_distance_miles = serializers.FloatField(
        source="analysis.route_distance_miles", read_only=True
    )
    estimated_duration_seconds = serializers.IntegerField(
        source="analysis.estimated_duration_seconds", read_only=True
    )
    average_risk_score = serializers.FloatField(
        source="analysis.average_risk_score", read_only=True
    )
    highest_weather_risk = serializers.CharField(
        source="analysis.highest_weather_risk", read_only=True
    )
    severe_risk_miles = serializers.FloatField(
        source="analysis.severe_risk_miles", read_only=True
    )
    high_risk_miles = serializers.FloatField(source="analysis.high_risk_miles", read_only=True)
    no_travel_miles = serializers.FloatField(source="analysis.no_travel_miles", read_only=True)
    forecast_coverage_pct = serializers.FloatField(
        source="analysis.forecast_coverage_pct", read_only=True
    )
    data_source_routing = serializers.CharField(
        source="analysis.data_source_routing", read_only=True
    )
    data_source_weather = serializers.CharField(
        source="analysis.data_source_weather", read_only=True
    )

    class Meta:
        model = SavedRoute
        fields = [
            "id",
            "title",
            "created_at",
            "analysis_id",
            "analyzed_at",
            "origin_label",
            "destination_label",
            "origin_coordinates",
            "destination_coordinates",
            "departure_iso",
            "load_weight_lbs",
            "checkpoint_interval_miles",
            "is_demo_mode",
            "has_safe_route",
            "recommended_route_name",
            "route_distance_miles",
            "estimated_duration_seconds",
            "average_risk_score",
            "highest_weather_risk",
            "severe_risk_miles",
            "high_risk_miles",
            "no_travel_miles",
            "forecast_coverage_pct",
            "data_source_routing",
            "data_source_weather",
        ]


class SavedRouteDetailSerializer(SavedRouteSummarySerializer):
    analysis_result = serializers.JSONField(source="analysis.analysis_result", read_only=True)
    is_historical = serializers.SerializerMethodField()

    class Meta(SavedRouteSummarySerializer.Meta):
        fields = SavedRouteSummarySerializer.Meta.fields + [
            "analysis_result",
            "is_historical",
        ]

    def get_is_historical(self, obj: SavedRoute) -> bool:
        return True


class SaveRouteCreateSerializer(serializers.Serializer):
    analysis_id = serializers.IntegerField(required=True, min_value=1)
    title = serializers.CharField(required=False, allow_blank=True, max_length=255)
