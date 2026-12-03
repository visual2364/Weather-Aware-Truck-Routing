"""Scoped rate-limiting throttles for auth endpoints and route analysis."""

from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class AuthRateThrottle(AnonRateThrottle):
    scope = "auth"


class RouteAnalyzeAnonThrottle(AnonRateThrottle):
    scope = "route_analyze_anon"


class RouteAnalyzeUserThrottle(UserRateThrottle):
    scope = "route_analyze_user"
