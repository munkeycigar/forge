"""Serializers for AI authoring job API payloads."""

from rest_framework import serializers

from accounts.models import Organization
from ai_authoring.models import AiAuthoringJob
from library.models import Resource


class AiAuthoringJobSerializer(serializers.ModelSerializer):
    type = serializers.CharField(source="job_type", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = AiAuthoringJob
        fields = ["id", "type", "status", "input", "result", "error", "createdAt", "updatedAt"]
        read_only_fields = fields


class GenerateAgentRequestSerializer(serializers.Serializer):
    organization = serializers.PrimaryKeyRelatedField(queryset=Organization.objects.all())
    intent = serializers.CharField(allow_blank=False)


class ExpandResourceRequestSerializer(serializers.Serializer):
    resource = serializers.PrimaryKeyRelatedField(
        queryset=Resource.objects.select_related("organization").all()
    )
    instruction = serializers.CharField(allow_blank=False)
