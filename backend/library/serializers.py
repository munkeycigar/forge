"""Serializers for versioned library resource API payloads."""

from rest_framework import serializers

from accounts.models import Organization, Team
from library.models import Resource, ResourceVersion


class ResourceVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResourceVersion
        fields = ["id", "version_number", "body", "schema", "change_summary", "created_at"]
        read_only_fields = ["id", "version_number", "created_at"]


class ResourceVersionCreateSerializer(serializers.Serializer):
    body = serializers.CharField(required=False, allow_blank=True, default="")
    schema = serializers.JSONField(required=False, default=dict)
    change_summary = serializers.CharField(required=False, allow_blank=True, default="")


class ResourceSerializer(serializers.ModelSerializer):
    latest_version = ResourceVersionSerializer(read_only=True)

    class Meta:
        model = Resource
        fields = [
            "id",
            "organization",
            "team",
            "resource_type",
            "title",
            "description",
            "latest_version",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class ResourceCreateSerializer(serializers.Serializer):
    organization = serializers.PrimaryKeyRelatedField(queryset=Organization.objects.all())
    team = serializers.PrimaryKeyRelatedField(
        queryset=Team.objects.all(),
        required=False,
        allow_null=True,
    )
    resource_type = serializers.ChoiceField(choices=Resource.ResourceType.choices)
    title = serializers.CharField(max_length=180)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    body = serializers.CharField(required=False, allow_blank=True, default="")
    schema = serializers.JSONField(required=False, default=dict)

    def validate(self, attrs):
        team = attrs.get("team")
        organization = attrs["organization"]
        if team is not None and team.organization_id != organization.id:
            raise serializers.ValidationError({"team": "Team must belong to the organization."})
        return attrs
