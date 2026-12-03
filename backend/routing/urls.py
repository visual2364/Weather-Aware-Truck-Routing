"""URL routes for routing, saved routes, history, and dashboard statistics."""

from django.urls import path

from .views import (
    AnalyzeRoutesView,
    DashboardStatsView,
    GeocodeSearchView,
    HealthCheckView,
    HistoryDetailView,
    HistoryListView,
    SavedRouteDetailView,
    SavedRouteListCreateView,
)

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="api-health"),
    path("geocode/", GeocodeSearchView.as_view(), name="api-geocode"),
    path("routes/analyze/", AnalyzeRoutesView.as_view(), name="api-routes-analyze"),
    path("saved-routes/", SavedRouteListCreateView.as_view(), name="api-saved-routes"),
    path("saved-routes/<int:pk>/", SavedRouteDetailView.as_view(), name="api-saved-route-detail"),
    path("history/", HistoryListView.as_view(), name="api-history"),
    path("history/<int:pk>/", HistoryDetailView.as_view(), name="api-history-detail"),
    path("dashboard/stats/", DashboardStatsView.as_view(), name="api-dashboard-stats"),
]
