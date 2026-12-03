"""Tests for JWT registration, login, refresh rotation, logout, profile, and password change."""

from datetime import timedelta

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

User = get_user_model()


@pytest.mark.django_db
class TestAuthLifecycleAndSecurity:
    def setup_method(self):
        cache.clear()
        self.client = APIClient()
        self.register_payload = {
            "full_name": "Alex Morgan",
            "email": "alex.morgan@freight.io",
            "password": "StrongTruck!Password92",
            "confirm_password": "StrongTruck!Password92",
        }

    def test_successful_registration_hashes_password_and_sets_httponly_cookie(self):
        resp = self.client.post("/api/auth/register/", self.register_payload, format="json")
        assert resp.status_code == 201
        assert "access" in resp.data
        assert resp.data["user"]["email"] == "alex.morgan@freight.io"
        assert resp.data["user"]["initials"] == "AM"
        assert settings.JWT_REFRESH_COOKIE_NAME in resp.cookies
        cookie = resp.cookies[settings.JWT_REFRESH_COOKIE_NAME]
        assert cookie["httponly"] is True

        user = User.objects.get(email="alex.morgan@freight.io")
        assert user.password != self.register_payload["password"]
        assert user.check_password(self.register_payload["password"])

    def test_duplicate_email_case_insensitive_rejected(self):
        self.client.post("/api/auth/register/", self.register_payload, format="json")
        dup = {**self.register_payload, "email": "ALEX.MORGAN@FREIGHT.IO"}
        resp = self.client.post("/api/auth/register/", dup, format="json")
        assert resp.status_code == 400
        assert "email" in resp.data["details"]

    def test_invalid_email_and_weak_password_rejected(self):
        bad_email = {**self.register_payload, "email": "not-an-email"}
        r1 = self.client.post("/api/auth/register/", bad_email, format="json")
        assert r1.status_code == 400

        weak_pw = {
            **self.register_payload,
            "password": "123",
            "confirm_password": "123",
        }
        r2 = self.client.post("/api/auth/register/", weak_pw, format="json")
        assert r2.status_code == 400
        assert "password" in r2.data["details"]

    def test_incorrect_login_returns_generic_401_message(self):
        self.client.post("/api/auth/register/", self.register_payload, format="json")

        bad_pw = self.client.post(
            "/api/auth/login/",
            {"email": "alex.morgan@freight.io", "password": "WrongPassword99!"},
            format="json",
        )
        missing_user = self.client.post(
            "/api/auth/login/",
            {"email": "nonexistent@freight.io", "password": "WrongPassword99!"},
            format="json",
        )
        assert bad_pw.status_code == 401
        assert missing_user.status_code == 401
        assert bad_pw.data["error"] == missing_user.data["error"] == "Invalid email or password."

    def test_successful_login_refresh_rotation_and_logout_revocation(self):
        self.client.post("/api/auth/register/", self.register_payload, format="json")
        self.client.cookies.clear()

        login_resp = self.client.post(
            "/api/auth/login/",
            {
                "email": "ALEX.MORGAN@FREIGHT.IO",
                "password": self.register_payload["password"],
            },
            format="json",
        )
        assert login_resp.status_code == 200
        first_refresh = login_resp.cookies[settings.JWT_REFRESH_COOKIE_NAME].value

        # Refresh rotates token and issues new access token
        refresh_resp = self.client.post("/api/auth/refresh/")
        assert refresh_resp.status_code == 200
        assert "access" in refresh_resp.data
        second_refresh = refresh_resp.cookies[settings.JWT_REFRESH_COOKIE_NAME].value
        assert second_refresh != first_refresh

        # Replaying old blacklisted refresh token fails
        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = first_refresh
        replay_resp = self.client.post("/api/auth/refresh/")
        assert replay_resp.status_code == 401

        # Logout revokes current refresh token
        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = second_refresh
        logout_resp = self.client.post("/api/auth/logout/")
        assert logout_resp.status_code == 200

        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = second_refresh
        post_logout_refresh = self.client.post("/api/auth/refresh/")
        assert post_logout_refresh.status_code == 401

        # Corrupted / invalid refresh cookie returns 401 and clears cookie
        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = "corrupted.jwt.payload"
        corrupted_resp = self.client.post("/api/auth/refresh/")
        assert corrupted_resp.status_code == 401
        assert corrupted_resp.cookies[settings.JWT_REFRESH_COOKIE_NAME].value == ""

    def test_expired_access_token_rejected_and_protected_endpoints_require_auth(self):
        self.client.post("/api/auth/register/", self.register_payload, format="json")
        user = User.objects.get(email="alex.morgan@freight.io")

        # Unauthenticated calls fail
        assert self.client.get("/api/auth/profile/").status_code == 401
        assert self.client.get("/api/saved-routes/").status_code == 401
        assert self.client.get("/api/history/").status_code == 401
        assert self.client.get("/api/dashboard/stats/").status_code == 401

        # Expired JWT rejected
        expired_token = AccessToken.for_user(user)
        expired_token.set_exp(lifetime=timedelta(seconds=-10))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(expired_token)}")
        assert self.client.get("/api/auth/profile/").status_code == 401

    def test_profile_update_and_change_password(self):
        reg = self.client.post("/api/auth/register/", self.register_payload, format="json")
        access = reg.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        patch_resp = self.client.patch(
            "/api/auth/profile/",
            {
                "full_name": "Alex R. Morgan",
                "preferred_load_weight": 44000,
                "preferred_checkpoint_interval": 10,
                "theme_preference": "dark",
            },
            format="json",
        )
        assert patch_resp.status_code == 200
        assert patch_resp.data["full_name"] == "Alex R. Morgan"
        assert patch_resp.data["preferred_load_weight"] == 44000
        assert patch_resp.data["preferred_checkpoint_interval"] == 10
        assert patch_resp.data["theme_preference"] == "dark"

        # Wrong current password rejected
        bad_cpw = self.client.post(
            "/api/auth/change-password/",
            {
                "current_password": "IncorrectPassword!",
                "new_password": "NewStrong!Password44",
                "confirm_new_password": "NewStrong!Password44",
            },
            format="json",
        )
        assert bad_cpw.status_code == 400

        # Correct current password succeeds
        good_cpw = self.client.post(
            "/api/auth/change-password/",
            {
                "current_password": self.register_payload["password"],
                "new_password": "NewStrong!Password44",
                "confirm_new_password": "NewStrong!Password44",
            },
            format="json",
        )
        assert good_cpw.status_code == 200

        # New password works for login; old fails
        self.client.credentials()
        assert (
            self.client.post(
                "/api/auth/login/",
                {"email": "alex.morgan@freight.io", "password": self.register_payload["password"]},
                format="json",
            ).status_code
            == 401
        )
        assert (
            self.client.post(
                "/api/auth/login/",
                {"email": "alex.morgan@freight.io", "password": "NewStrong!Password44"},
                format="json",
            ).status_code
            == 200
        )
