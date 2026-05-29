"""Serializers for tenant context API responses."""

from rest_framework import serializers

from accounts.models import Membership, Organization, Team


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
