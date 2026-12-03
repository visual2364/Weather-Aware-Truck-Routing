"""User profile model storing non-sensitive driver/dispatcher preferences."""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class UserProfile(models.Model):
    INTERVAL_CHOICES = [
        (10, "10 miles"),
        (25, "25 miles"),
        (50, "50 miles"),
    ]
    THEME_CHOICES = [
        ("light", "Light"),
        ("dark", "Dark"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150)
    preferred_load_weight = models.FloatField(
        default=35000.0,
        validators=[MinValueValidator(1.0), MaxValueValidator(200000.0)],
    )
    preferred_checkpoint_interval = models.IntegerField(
        default=25,
        choices=INTERVAL_CHOICES,
    )
    theme_preference = models.CharField(
        max_length=16,
        default="light",
        choices=THEME_CHOICES,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.full_name} ({self.user.email})"

    @property
    def initials(self) -> str:
        parts = [p for p in (self.full_name or self.user.email).strip().split() if p]
        if len(parts) >= 2:
            return (parts[0][0] + parts[-1][0]).upper()
        if parts:
            return parts[0][:2].upper()
        return "WR"
