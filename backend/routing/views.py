"""API views for health, geocoding, route analysis, saved routes, history, and stats."""

import logging
import math
from datetime import timedelta, timezone
from typing import Any, Dict, List, Optional

from django.conf import settings
from django.db import DatabaseError
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.throttles import RouteAnalyzeAnonThrottle, RouteAnalyzeUserThrottle
from recommendations.engine import recommend_routes
from risk_engine.summary import summarize_route_risk
from weather.checkpoints import haversine_miles, sample_route_checkpoints
from weather.client import enrich_checkpoints_with_weather

from .client import (
    MissingApiKeyError,
    RoutingProviderError,
    fetch_truck_routes,
    geocode_autocomplete,
    geocode_search_single,
)
from .demo_data import (
    generate_demo_routes,
    generate_demo_weather_series,
    resolve_demo_location,
    search_demo_locations,
)
from .models import RouteAnalysisRecord, SavedRoute
from .serializers import (
    AnalyzeRoutesRequestSerializer,
    RouteHistoryDetailSerializer,
    RouteHistorySummarySerializer,
    SaveRouteCreateSerializer,
    SavedRouteDetailSerializer,
    SavedRouteSummarySerializer,
)

logger = logging.getLogger(__name__)


def _paginate_queryset(queryset, request, default_page_size: int = 10):
    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        page_size = min(50, max(1, int(request.query_params.get("page_size", default_page_size))))
    except (TypeError, ValueError):
        page_size = default_page_size

    total_count = queryset.count()
    total_pages = max(1, math.ceil(total_count / page_size))
    safe_page = min(page, total_pages)
    offset = (safe_page - 1) * page_size
    items = list(queryset[offset : offset + page_size])
    return items, {
        "count": total_count,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


class HealthCheckView(APIView):
    """Report backend status and external API configuration without exposing secrets."""

    permission_classes = [AllowAny]

    def get(self, request):
        ors_configured = bool(settings.ORS_API_KEY)
        return Response(
            {
                "status": "ok",
                "service": "weather-aware-truck-routing",
                "apis": {
                    "openrouteservice": {
                        "configured": ors_configured,
                        "base_url": settings.ORS_BASE_URL,
                        "geocode_base_url": settings.ORS_GEOCODE_BASE_URL,
                        "status": "ready" if ors_configured else "missing_api_key",
                        "message": (
                            "OpenRouteService API key is configured for live HGV routing and geocoding."
                            if ors_configured
                            else "ORS_API_KEY is not set. Live routing is unavailable until configured; Demo Mode is available for UI testing."
                        ),
                    },
                    "open_meteo": {
                        "configured": True,
                        "base_url": settings.OPEN_METEO_BASE_URL,
                        "status": "ready",
                        "message": "Open-Meteo forecast endpoint is enabled (no API key required).",
                    },
                },
                "demo_mode_available": True,
            },
            status=status.HTTP_200_OK,
        )


class GeocodeSearchView(APIView):
    """Search locations using OpenRouteService autocomplete (or Demo locations when demo=true)."""

    permission_classes = [AllowAny]

    def get(self, request):
        query = (request.query_params.get("q") or "").strip()
        demo = (request.query_params.get("demo") or "").lower() in ("true", "1", "yes")

        if len(query) < 2 and not demo:
            return Response({"results": [], "is_demo": False}, status=status.HTTP_200_OK)

        if demo:
            return Response(
                {
                    "results": search_demo_locations(query),
                    "is_demo": True,
                },
                status=status.HTTP_200_OK,
            )

        try:
            results = geocode_autocomplete(query)
            return Response({"results": results, "is_demo": False}, status=status.HTTP_200_OK)
        except MissingApiKeyError as exc:
            return Response(
                {
                    "error": str(exc),
                    "code": "ORS_API_KEY_MISSING",
                    "results": [],
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except RoutingProviderError as exc:
            return Response(
                {
                    "error": str(exc),
                    "code": "GEOCODE_PROVIDER_ERROR",
                    "results": [],
                },
                status=exc.status_code,
            )


class AnalyzeRoutesView(APIView):
    """Generate truck route alternatives, sample weather checkpoints, score risk, and recommend."""

    permission_classes = [AllowAny]
    throttle_classes = [RouteAnalyzeAnonThrottle, RouteAnalyzeUserThrottle]

    def post(self, request):
        serializer = AnalyzeRoutesRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {
                    "error": "Invalid route planning parameters.",
                    "code": "VALIDATION_ERROR",
                    "details": serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = serializer.validated_data
        origin_in = data["origin"]
        dest_in = data["destination"]
        departure_dt_utc = data["departure_dt_utc"]
        load_weight_lbs = float(data["load_weight_lbs"])
        interval_miles = int(data["checkpoint_interval_miles"])
        demo_mode = bool(data.get("demo_mode", False))
        demo_severe = bool(data.get("demo_severe_scenario", False))
        analysis_request_id = (data.get("analysis_request_id") or "").strip()

        notices: List[str] = []

        # 1. Resolve Origin & Destination coordinates
        if demo_mode:
            origin_resolved = self._resolve_demo_point(origin_in, fallback_index=0)
            dest_resolved = self._resolve_demo_point(dest_in, fallback_index=1)
            if origin_resolved is None or dest_resolved is None:
                return Response(
                    {
                        "error": "Could not resolve demo locations. Please select locations from the demo autocomplete suggestions.",
                        "code": "INVALID_LOCATION",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            try:
                origin_resolved = self._resolve_live_point(origin_in)
                dest_resolved = self._resolve_live_point(dest_in)
            except MissingApiKeyError as exc:
                return Response(
                    {
                        "error": str(exc),
                        "code": "ORS_API_KEY_MISSING",
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except RoutingProviderError as exc:
                return Response(
                    {
                        "error": str(exc),
                        "code": "GEOCODE_ERROR",
                    },
                    status=exc.status_code,
                )

        if (
            haversine_miles(
                origin_resolved["lat"],
                origin_resolved["lon"],
                dest_resolved["lat"],
                dest_resolved["lon"],
            )
            < 0.25
        ):
            return Response(
                {
                    "error": "Origin and destination resolve to the same location. Please choose distinct locations.",
                    "code": "SAME_LOCATION",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2. Fetch candidate routes (live ORS or explicit Demo Mode)
        alternatives_note: Optional[str] = None
        if demo_mode:
            raw_routes = generate_demo_routes(
                origin_resolved["lat"],
                origin_resolved["lon"],
                dest_resolved["lat"],
                dest_resolved["lon"],
            )
            notices.append(
                "DEMO MODE ACTIVE: Routes and weather forecasts shown below are simulated "
                "for local UI evaluation and do not represent live road or weather conditions."
            )
        else:
            try:
                raw_routes, alternatives_note = fetch_truck_routes(
                    origin_resolved["lat"],
                    origin_resolved["lon"],
                    dest_resolved["lat"],
                    dest_resolved["lon"],
                )
            except MissingApiKeyError as exc:
                return Response(
                    {
                        "error": str(exc),
                        "code": "ORS_API_KEY_MISSING",
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except RoutingProviderError as exc:
                return Response(
                    {
                        "error": str(exc),
                        "code": "ROUTING_PROVIDER_ERROR",
                    },
                    status=exc.status_code,
                )

        if alternatives_note:
            notices.append(alternatives_note)

        # 3. Sample checkpoints, attach weather + risk, and summarize each route
        weather_errors: List[str] = []
        evaluated_routes: List[Dict[str, Any]] = []

        for r_idx, route in enumerate(raw_routes):
            checkpoints = sample_route_checkpoints(
                coordinates=route["coordinates"],
                total_distance_miles=route["distance_miles"],
                total_duration_seconds=route["duration_seconds"],
                departure_dt_utc=departure_dt_utc,
                interval_miles=interval_miles,
                segment_durations=route.get("segment_durations"),
            )

            if demo_mode:
                precomputed = generate_demo_weather_series(
                    route_index=r_idx,
                    checkpoints=checkpoints,
                    departure_dt_utc=departure_dt_utc,
                    severe_demo=demo_severe,
                )
                w_err = enrich_checkpoints_with_weather(
                    checkpoints=checkpoints,
                    load_weight_lbs=load_weight_lbs,
                    departure_dt_utc=departure_dt_utc,
                    precomputed_series=precomputed,
                )
            else:
                w_err = enrich_checkpoints_with_weather(
                    checkpoints=checkpoints,
                    load_weight_lbs=load_weight_lbs,
                    departure_dt_utc=departure_dt_utc,
                )

            if w_err and w_err not in weather_errors:
                weather_errors.append(w_err)

            summary = summarize_route_risk(
                checkpoints=checkpoints,
                total_distance_miles=route["distance_miles"],
                duration_seconds=route["duration_seconds"],
            )

            evaluated_routes.append(
                {
                    "id": route["id"],
                    "name": route["name"],
                    "coordinates": route["coordinates"],
                    "checkpoints": checkpoints,
                    "summary": summary,
                }
            )

        if weather_errors:
            notices.append(
                "Some weather forecast requests encountered errors; affected checkpoints are "
                "marked 'Unknown' rather than assumed safe. Details: " + "; ".join(weather_errors)
            )

        if any(r["summary"]["unavailable_weather_checkpoints"] > 0 for r in evaluated_routes):
            notices.append(
                "Forecast data was unavailable for one or more checkpoint arrival times "
                "(for example, arrival times beyond Open-Meteo's 16-day forecast horizon). "
                "Unavailable segments are reported separately and never classified as Low risk."
            )

        # 4. Run transparent recommendation engine
        recommendation = recommend_routes(evaluated_routes)

        # 5. Build 0-48h slider reference timestamps
        base_hour_utc = departure_dt_utc.replace(minute=0, second=0, microsecond=0)
        slider_hours = [
            {
                "offset_hour": offset,
                "timestamp_iso": (base_hour_utc + timedelta(hours=offset)).isoformat(),
            }
            for offset in range(49)
        ]

        data_source = {
            "routing": "Simulated Demo Corridors" if demo_mode else "OpenRouteService (driving-hgv)",
            "weather": "Simulated Demo Forecast" if demo_mode else "Open-Meteo Hourly Forecast",
        }
        response_payload: Dict[str, Any] = {
            "is_demo": demo_mode,
            "data_source": data_source,
            "request": {
                "origin": origin_resolved,
                "destination": dest_resolved,
                "departure_utc": departure_dt_utc.astimezone(timezone.utc).isoformat(),
                "timezone": data.get("timezone", "UTC"),
                "load_weight_lbs": load_weight_lbs,
                "checkpoint_interval_miles": interval_miles,
            },
            "notices": notices,
            "recommendation": recommendation,
            "routes": evaluated_routes,
            "slider_hours": slider_hours,
        }

        # Identify focus route for flattened summary metrics
        focus_route_id = (
            recommendation.get("recommended_route_id")
            or recommendation.get("least_risk_route_id")
            or (evaluated_routes[0]["id"] if evaluated_routes else "")
        )
        focus_route = next((r for r in evaluated_routes if r["id"] == focus_route_id), None)
        rec_name = ""
        if recommendation.get("recommended_route_id") and focus_route:
            rec_name = focus_route["name"]

        focus_summary = focus_route["summary"] if focus_route else {}
        is_authenticated = bool(request.user and request.user.is_authenticated)
        analysis_id: Optional[int] = None

        try:
            if is_authenticated:
                existing = None
                if analysis_request_id:
                    existing = RouteAnalysisRecord.objects.filter(
                        user=request.user,
                        analysis_request_id=analysis_request_id,
                    ).first()
                if existing is not None:
                    analysis_id = existing.id
                else:
                    record = RouteAnalysisRecord.objects.create(
                        user=request.user,
                        origin_label=origin_resolved["label"],
                        destination_label=dest_resolved["label"],
                        origin_coordinates={"lat": origin_resolved["lat"], "lon": origin_resolved["lon"]},
                        destination_coordinates={"lat": dest_resolved["lat"], "lon": dest_resolved["lon"]},
                        departure_iso=departure_dt_utc.isoformat(),
                        load_weight_lbs=load_weight_lbs,
                        checkpoint_interval_miles=interval_miles,
                        is_demo_mode=demo_mode,
                        routes_returned=len(evaluated_routes),
                        has_safe_route=recommendation["has_safe_route"],
                        recommended_route_id=recommendation.get("recommended_route_id") or "",
                        recommended_route_name=rec_name,
                        route_distance_miles=focus_summary.get("total_distance_miles"),
                        estimated_duration_seconds=focus_summary.get("duration_seconds"),
                        average_risk_score=focus_summary.get("average_risk_score"),
                        highest_weather_risk=focus_summary.get("highest_observed_risk", "Unknown"),
                        severe_risk_miles=focus_summary.get("severe_risk_miles", 0.0),
                        high_risk_miles=focus_summary.get("high_risk_miles", 0.0),
                        no_travel_miles=focus_summary.get("no_travel_miles", 0.0),
                        forecast_coverage_pct=focus_summary.get("weather_coverage_pct", 0.0),
                        data_source_routing=data_source["routing"],
                        data_source_weather=data_source["weather"],
                        analysis_result=response_payload,
                        analysis_request_id=analysis_request_id,
                    )
                    analysis_id = record.id
            else:
                RouteAnalysisRecord.objects.create(
                    user=None,
                    origin_label=origin_resolved["label"],
                    destination_label=dest_resolved["label"],
                    origin_coordinates={"lat": origin_resolved["lat"], "lon": origin_resolved["lon"]},
                    destination_coordinates={"lat": dest_resolved["lat"], "lon": dest_resolved["lon"]},
                    departure_iso=departure_dt_utc.isoformat(),
                    load_weight_lbs=load_weight_lbs,
                    checkpoint_interval_miles=interval_miles,
                    is_demo_mode=demo_mode,
                    routes_returned=len(evaluated_routes),
                    has_safe_route=recommendation["has_safe_route"],
                    recommended_route_id=recommendation.get("recommended_route_id") or "",
                    recommended_route_name=rec_name,
                    route_distance_miles=focus_summary.get("total_distance_miles"),
                    estimated_duration_seconds=focus_summary.get("duration_seconds"),
                    average_risk_score=focus_summary.get("average_risk_score"),
                    highest_weather_risk=focus_summary.get("highest_observed_risk", "Unknown"),
                    severe_risk_miles=focus_summary.get("severe_risk_miles", 0.0),
                    high_risk_miles=focus_summary.get("high_risk_miles", 0.0),
                    no_travel_miles=focus_summary.get("no_travel_miles", 0.0),
                    forecast_coverage_pct=focus_summary.get("weather_coverage_pct", 0.0),
                    data_source_routing=data_source["routing"],
                    data_source_weather=data_source["weather"],
                )
        except DatabaseError as exc:
            logger.warning("Could not persist RouteAnalysisRecord: %s", exc)

        response_payload["analysis_id"] = analysis_id
        return Response(response_payload, status=status.HTTP_200_OK)

    @staticmethod
    def _resolve_live_point(loc_input: Dict[str, Any]) -> Dict[str, Any]:
        if loc_input.get("lat") is not None and loc_input.get("lon") is not None:
            return {
                "label": loc_input["label"],
                "lat": float(loc_input["lat"]),
                "lon": float(loc_input["lon"]),
            }
        resolved = geocode_search_single(loc_input["label"])
        return {
            "label": resolved["label"],
            "lat": resolved["lat"],
            "lon": resolved["lon"],
        }

    @staticmethod
    def _resolve_demo_point(
        loc_input: Dict[str, Any], fallback_index: int
    ) -> Optional[Dict[str, Any]]:
        if loc_input.get("lat") is not None and loc_input.get("lon") is not None:
            return {
                "label": loc_input["label"],
                "lat": float(loc_input["lat"]),
                "lon": float(loc_input["lon"]),
            }
        matched = resolve_demo_location(loc_input["label"])
        if matched:
            return {
                "label": matched["label"],
                "lat": matched["lat"],
                "lon": matched["lon"],
            }
        from .demo_data import DEMO_LOCATIONS

        if DEMO_LOCATIONS:
            hub = DEMO_LOCATIONS[fallback_index % len(DEMO_LOCATIONS)]
            return {
                "label": f"{loc_input['label']} (Demo: {hub['label']})",
                "lat": hub["lat"],
                "lon": hub["lon"],
            }
        return None


class SavedRouteListCreateView(APIView):
    """List and bookmark completed route analyses for the authenticated user."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = SavedRoute.objects.select_related("analysis").filter(user=request.user)

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(analysis__origin_label__icontains=search)
                | Q(analysis__destination_label__icontains=search)
            )

        risk = (request.query_params.get("risk") or "").strip()
        if risk and risk.lower() != "all":
            qs = qs.filter(analysis__highest_weather_risk__iexact=risk)

        mode = (request.query_params.get("mode") or "").strip().lower()
        if mode == "live":
            qs = qs.filter(analysis__is_demo_mode=False)
        elif mode == "demo":
            qs = qs.filter(analysis__is_demo_mode=True)

        items, meta = _paginate_queryset(qs, request, default_page_size=9)
        serializer = SavedRouteSummarySerializer(items, many=True)
        return Response(
            {
                **meta,
                "results": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        serializer = SaveRouteCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {
                    "error": "Invalid saved route payload.",
                    "code": "VALIDATION_ERROR",
                    "details": serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        analysis_id = serializer.validated_data["analysis_id"]
        # Strictly enforce ownership on the referenced analysis
        analysis = get_object_or_404(
            RouteAnalysisRecord,
            id=analysis_id,
            user=request.user,
        )

        default_title = f"{analysis.origin_label} → {analysis.destination_label}"[:255]
        title = (serializer.validated_data.get("title") or "").strip() or default_title

        saved_route, created = SavedRoute.objects.get_or_create(
            user=request.user,
            analysis=analysis,
            defaults={"title": title},
        )
        return Response(
            {
                "created": created,
                "saved_route": SavedRouteSummarySerializer(saved_route).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class SavedRouteDetailView(APIView):
    """Retrieve historical details or delete a user-owned saved route."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        saved_route = get_object_or_404(
            SavedRoute.objects.select_related("analysis"),
            id=pk,
            user=request.user,
        )
        return Response(
            SavedRouteDetailSerializer(saved_route).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk: int):
        saved_route = get_object_or_404(SavedRoute, id=pk, user=request.user)
        saved_route.delete()
        return Response(
            {"detail": "Saved route deleted."},
            status=status.HTTP_200_OK,
        )


class HistoryListView(APIView):
    """List, filter, sort, paginate, or clear the authenticated user's route analysis history."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (
            RouteAnalysisRecord.objects.filter(user=request.user)
            .annotate(prefetched_saved_count=Count("saved_entries", filter=Q(saved_entries__user=request.user)))
        )

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(origin_label__icontains=search)
                | Q(destination_label__icontains=search)
                | Q(recommended_route_name__icontains=search)
            )

        mode = (request.query_params.get("mode") or "").strip().lower()
        if mode == "live":
            qs = qs.filter(is_demo_mode=False)
        elif mode == "demo":
            qs = qs.filter(is_demo_mode=True)

        risk = (request.query_params.get("risk") or "").strip()
        if risk and risk.lower() != "all":
            qs = qs.filter(highest_weather_risk__iexact=risk)

        safe = (request.query_params.get("safe") or "").strip().lower()
        if safe == "true":
            qs = qs.filter(has_safe_route=True)
        elif safe == "false":
            qs = qs.filter(has_safe_route=False)

        sort = (request.query_params.get("sort") or "newest").strip().lower()
        if sort == "oldest":
            qs = qs.order_by("created_at")
        elif sort == "risk":
            qs = qs.order_by("-average_risk_score", "-created_at")
        elif sort == "distance":
            qs = qs.order_by("-route_distance_miles", "-created_at")
        else:
            qs = qs.order_by("-created_at")

        items, meta = _paginate_queryset(qs, request, default_page_size=10)
        serializer = RouteHistorySummarySerializer(
            items, many=True, context={"user": request.user}
        )
        return Response(
            {
                **meta,
                "results": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request):
        deleted_count, _ = RouteAnalysisRecord.objects.filter(user=request.user).delete()
        return Response(
            {
                "detail": "Route analysis history cleared.",
                "deleted_count": deleted_count,
            },
            status=status.HTTP_200_OK,
        )


class HistoryDetailView(APIView):
    """Retrieve historical analysis details or delete a user-owned history entry."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        record = get_object_or_404(RouteAnalysisRecord, id=pk, user=request.user)
        return Response(
            RouteHistoryDetailSerializer(record, context={"user": request.user}).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk: int):
        record = get_object_or_404(RouteAnalysisRecord, id=pk, user=request.user)
        record.delete()
        return Response(
            {"detail": "History entry deleted."},
            status=status.HTTP_200_OK,
        )


class DashboardStatsView(APIView):
    """Return personalized database-derived statistics for the authenticated user."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_analyses = RouteAnalysisRecord.objects.filter(user=request.user)
        total_analyses = user_analyses.count()
        live_analyses_count = user_analyses.filter(is_demo_mode=False).count()
        demo_analyses_count = user_analyses.filter(is_demo_mode=True).count()
        no_safe_route_count = user_analyses.filter(has_safe_route=False).count()
        total_saved_routes = SavedRoute.objects.filter(user=request.user).count()

        recent = user_analyses.order_by("-created_at")[:5]
        recent_corridors = [
            {
                "id": r.id,
                "origin_label": r.origin_label,
                "destination_label": r.destination_label,
                "origin_coordinates": r.origin_coordinates,
                "destination_coordinates": r.destination_coordinates,
                "load_weight_lbs": r.load_weight_lbs,
                "checkpoint_interval_miles": r.checkpoint_interval_miles,
                "recommended_route_name": r.recommended_route_name,
                "has_safe_route": r.has_safe_route,
                "highest_weather_risk": r.highest_weather_risk,
                "is_demo_mode": r.is_demo_mode,
                "created_at": r.created_at,
            }
            for r in recent
        ]

        return Response(
            {
                "total_analyses": total_analyses,
                "total_saved_routes": total_saved_routes,
                "live_analyses_count": live_analyses_count,
                "demo_analyses_count": demo_analyses_count,
                "no_safe_route_count": no_safe_route_count,
                "recent_corridors": recent_corridors,
            },
            status=status.HTTP_200_OK,
        )
