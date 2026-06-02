"""Serializers for agent manifest and compiled prompt API payloads."""

from django.db import transaction
from rest_framework import serializers

from accounts.models import Organization, Team
from agents.models import Agent, AgentResourcePin, CompiledPromptSnapshot
from core.permissions import user_can_access_org
from library.models import ResourceVersion


class AgentResourcePinSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    resourceId = serializers.UUIDField(read_only=True)
    resourceVersionId = serializers.PrimaryKeyRelatedField(
        source="resource_version",
        queryset=ResourceVersion.objects.select_related("resource").all(),
    )
    resourceType = serializers.CharField(read_only=True)
    sortOrder = serializers.IntegerField(source="sort_order", min_value=0, required=False, default=0)

    def to_representation(self, instance):
        version = instance.resource_version
        resource = version.resource
        return {
            "id": str(instance.id),
            "resourceId": str(resource.id),
            "resourceVersionId": str(version.id),
            "resourceType": resource.resource_type,
            "sortOrder": instance.sort_order,
        }


class AgentSerializer(serializers.ModelSerializer):
    organizationId = serializers.PrimaryKeyRelatedField(
        source="organization",
        queryset=Organization.objects.all(),
    )
    teamId = serializers.PrimaryKeyRelatedField(
        source="team",
        queryset=Team.objects.select_related("organization").all(),
        required=False,
        allow_null=True,
    )
    name = serializers.CharField(source="title", max_length=180)
    pins = AgentResourcePinSerializer(source="resource_pins", many=True, required=False)
    canvas = serializers.JSONField(source="canvas_layout", required=False, default=dict)
    compilationSettings = serializers.JSONField(
        source="compilation_settings",
        required=False,
        default=dict,
    )
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Agent
        fields = [
            "id",
            "organizationId",
            "teamId",
            "name",
            "role",
            "instructions",
            "pins",
            "canvas",
            "compilationSettings",
            "createdAt",
            "updatedAt",
        ]
        read_only_fields = ["id", "createdAt", "updatedAt"]

    def validate(self, attrs):
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        organization = attrs.get("organization") or getattr(self.instance, "organization", None)
        if organization is None:
            raise serializers.ValidationError({"organizationId": "This field is required."})
        if not user_can_access_org(actor, organization):
            raise serializers.ValidationError(
                {"organizationId": "User cannot access this organization."}
            )

        team = attrs.get("team", getattr(self.instance, "team", None))
        if team is not None and team.organization_id != organization.id:
            raise serializers.ValidationError({"teamId": "Team must belong to the organization."})

        submitted_pins = attrs.get("resource_pins")
        if submitted_pins is None and self.instance is not None:
            pin_resources = (
                pin.resource_version.resource
                for pin in self.instance.resource_pins.select_related(
                    "resource_version__resource"
                )
            )
        else:
            pin_resources = (pin["resource_version"].resource for pin in submitted_pins or [])

        for resource in pin_resources:
            if resource.organization_id != organization.id:
                raise serializers.ValidationError(
                    {"pins": "Pinned resource versions must belong to the agent organization."}
                )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        pins = validated_data.pop("resource_pins", [])
        agent = Agent.objects.create(**validated_data)
        self._replace_pins(agent=agent, pins=pins)
        return agent

    @transaction.atomic
    def update(self, instance, validated_data):
        pins = validated_data.pop("resource_pins", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if pins is not None:
            self._replace_pins(agent=instance, pins=pins)
        return instance

    def _replace_pins(self, *, agent: Agent, pins: list[dict]) -> None:
        AgentResourcePin.objects.filter(agent=agent).delete()
        for pin in pins:
            AgentResourcePin.objects.create(agent=agent, **pin)


class CompiledPromptSnapshotSerializer(serializers.ModelSerializer):
    agentId = serializers.UUIDField(source="agent_id", read_only=True)
    compiledPrompt = serializers.CharField(source="compiled_prompt", read_only=True)
    sourceVersionIds = serializers.JSONField(source="source_version_ids", read_only=True)
    artifacts = serializers.JSONField(read_only=True)
    compiledAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = CompiledPromptSnapshot
        fields = ["agentId", "compiledPrompt", "sourceVersionIds", "artifacts", "compiledAt"]


class UpgradePreviewSerializer(serializers.Serializer):
    def to_representation(self, instance):
        diff = instance["diff"]
        return {
            "pinId": str(instance["pin_id"]),
            "resourceId": str(instance["resource_id"]),
            "currentVersionId": str(instance["current_version_id"]),
            "latestVersionId": str(instance["latest_version_id"]),
            "resourceName": instance["resource_title"],
            "resourceType": instance["resource_type"],
            "diff": {
                "fromVersion": diff["from_version"],
                "toVersion": diff["to_version"],
                "summary": diff["summary"],
                "unifiedDiff": diff["unified_diff"],
            },
        }


class PinUpgradeSelectionSerializer(serializers.Serializer):
    pinId = serializers.UUIDField(source="pin_id")
    targetVersionId = serializers.UUIDField(source="target_version_id")


class UpgradeApplySerializer(serializers.Serializer):
    upgrades = PinUpgradeSelectionSerializer(many=True, allow_empty=False)
