"""Serializers for tenant context API responses."""

from django.contrib.auth.models import User
from rest_framework import serializers

from accounts.models import Membership, Organization, Team


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email"]


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False, style={"input_type": "password"})


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = ["id", "name", "slug"]


class TeamSerializer(serializers.ModelSerializer):
    class Meta:
        model = Team
        fields = ["id", "name", "slug"]


class MembershipSerializer(serializers.ModelSerializer):
    organization = OrganizationSerializer()
    team = TeamSerializer(allow_null=True)

    class Meta:
        model = Membership
        fields = ["id", "organization", "team", "role"]
