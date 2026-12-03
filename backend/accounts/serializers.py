"""Serializers for user registration, email login, profile, and password updates."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from rest_framework import serializers

from .models import UserProfile

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    date_joined = serializers.DateTimeField(source="user.date_joined", read_only=True)
    initials = serializers.CharField(read_only=True)

    class Meta:
        model = UserProfile
        fields = [
            "id",
            "full_name",
            "email",
            "initials",
            "preferred_load_weight",
            "preferred_checkpoint_interval",
            "theme_preference",
            "date_joined",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "email", "initials", "date_joined", "created_at", "updated_at"]

    def validate_full_name(self, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return cleaned


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, required=True, allow_blank=False)
    email = serializers.EmailField(required=True, allow_blank=False)
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})
    confirm_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )

    def validate_full_name(self, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return cleaned

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(
            Q(email__iexact=normalized) | Q(username__iexact=normalized)
        ).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return normalized

    def validate(self, attrs):
        password = attrs.get("password") or ""
        confirm = attrs.get("confirm_password") or ""
        if password != confirm:
            raise serializers.ValidationError(
                {"confirm_password": "Password and confirmation password do not match."}
            )

        temp_user = User(
            username=attrs.get("email", ""),
            email=attrs.get("email", ""),
            first_name=attrs.get("full_name", ""),
        )
        try:
            validate_password(password, user=temp_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        email = validated_data["email"]
        full_name = validated_data["full_name"]
        password = validated_data["password"]

        parts = full_name.split(" ", 1)
        first_name = parts[0][:150]
        last_name = parts[1][:150] if len(parts) > 1 else ""

        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        profile, _ = UserProfile.objects.get_or_create(
            user=user,
            defaults={"full_name": full_name},
        )
        if profile.full_name != full_name:
            profile.full_name = full_name
            profile.save(update_fields=["full_name", "updated_at"])
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True, allow_blank=False)
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]

        user = User.objects.filter(
            Q(email__iexact=email) | Q(username__iexact=email)
        ).first()

        if user is None or not user.check_password(password) or not user.is_active:
            raise serializers.ValidationError("Invalid email or password.")

        attrs["user"] = user
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    new_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    confirm_new_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs):
        user = self.context["request"].user
        new_pw = attrs.get("new_password") or ""
        confirm = attrs.get("confirm_new_password") or ""
        if new_pw != confirm:
            raise serializers.ValidationError(
                {"confirm_new_password": "New password and confirmation do not match."}
            )
        if attrs.get("current_password") == new_pw:
            raise serializers.ValidationError(
                {"new_password": "New password must be different from your current password."}
            )
        try:
            validate_password(new_pw, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)}) from exc
        return attrs
