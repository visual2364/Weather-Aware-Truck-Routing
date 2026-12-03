"""Database models for route analysis history and user-saved routes."""

from django.conf import settings
from django.db import models


class RouteAnalysisRecord(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="route_analyses",
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    origin_label = models.CharField(max_length=255)
    destination_label = models.CharField(max_length=255)
    origin_coordinates = models.JSONField(default=dict, blank=True)
    destination_coordinates = models.JSONField(default=dict, blank=True)
    departure_iso = models.CharField(max_length=64)
    load_weight_lbs = models.FloatField()
    checkpoint_interval_miles = models.IntegerField()
    is_demo_mode = models.BooleanField(default=False)
    routes_returned = models.IntegerField(default=0)
    has_safe_route = models.BooleanField(default=True)
    recommended_route_id = models.CharField(max_length=64, blank=True, default="")
    recommended_route_name = models.CharField(max_length=128, blank=True, default="")
    route_distance_miles = models.FloatField(null=True, blank=True)
    estimated_duration_seconds = models.IntegerField(null=True, blank=True)
    average_risk_score = models.FloatField(null=True, blank=True)
    highest_weather_risk = models.CharField(max_length=32, blank=True, default="Unknown")
    severe_risk_miles = models.FloatField(default=0.0)
    high_risk_miles = models.FloatField(default=0.0)
    no_travel_miles = models.FloatField(default=0.0)
    forecast_coverage_pct = models.FloatField(default=0.0)
    data_source_routing = models.CharField(max_length=128, blank=True, default="")
    data_source_weather = models.CharField(max_length=128, blank=True, default="")
    analysis_result = models.JSONField(default=dict, blank=True)
    analysis_request_id = models.CharField(max_length=64, blank=True, default="", db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["user", "analysis_request_id"]),
        ]

    def __str__(self) -> str:
        return f"{self.origin_label} -> {self.destination_label} ({self.created_at:%Y-%m-%d %H:%M})"


class SavedRoute(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_routes",
        db_index=True,
    )
    analysis = models.ForeignKey(
        RouteAnalysisRecord,
        on_delete=models.CASCADE,
        related_name="saved_entries",
    )
    title = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "analysis"],
                name="unique_user_saved_analysis",
            )
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.user_id})"
