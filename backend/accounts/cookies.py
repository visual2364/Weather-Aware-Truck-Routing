"""HttpOnly refresh cookie helpers for secure JWT session lifecycle."""

from django.conf import settings
from rest_framework.response import Response


def set_refresh_cookie(response: Response, refresh_token: str) -> None:
    """Attach the refresh JWT in a scoped HttpOnly cookie."""
    max_age = int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds())
    response.set_cookie(
        key=settings.JWT_REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=max_age,
        httponly=True,
        secure=settings.JWT_COOKIE_SECURE,
        samesite=settings.JWT_COOKIE_SAMESITE,
        path="/api/auth/",
    )


def clear_refresh_cookie(response: Response) -> None:
    """Clear the scoped HttpOnly refresh cookie on logout or invalidation."""
    response.delete_cookie(
        key=settings.JWT_REFRESH_COOKIE_NAME,
        path="/api/auth/",
        samesite=settings.JWT_COOKIE_SAMESITE,
    )
