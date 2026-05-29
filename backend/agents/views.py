"""Tenant-filtered API views for agent manifests and prompt compilation."""

from django.db import transaction
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.response import Response

from agents.models import Agent, AgentResourcePin, CompiledPromptSnapshot
from agents.serializers import (
    AgentResourcePinSerializer,
    AgentSerializer,
    CompiledPromptSnapshotSerializer,
    UpgradeApplySerializer,
    UpgradePreviewSerializer,
)
from agents.services.compiler import (
    CompileManifestError,
    CompilePermissionError,
    compile_agent_prompt,
)
from agents.services.upgrades import (
    UpgradeConflictError,
    UpgradePermissionError,
    UpgradeValidationError,
    apply_pin_upgrade,
    list_outdated_pins,
)
from core.permissions import filter_org_queryset_for_user
from library.models import ResourceVersion


class UpgradeConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "upgrade_conflict"


class AgentViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    http_method_names = ["get", "post", "patch", "head", "options"]
    serializer_class = AgentSerializer

    def get_queryset(self):
        return filter_org_queryset_for_user(
            Agent.objects.select_related("organization", "team", "created_by").prefetch_related(
                "resource_pins__resource_version__resource"
            ),
            self.request.user,
        )

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def compile(self, request, pk=None):
        agent = self.get_object()
        try:
            result = compile_agent_prompt(agent=agent, actor=request.user)
        except CompilePermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        except CompileManifestError as exc:
            raise ValidationError(str(exc)) from exc

        snapshot = CompiledPromptSnapshot.objects.create(
            agent=agent,
            created_by=request.user,
            compiled_prompt=result.prompt,
            source_version_ids=[str(version_id) for version_id in result.source_version_ids],
            manifest_snapshot=result.manifest_snapshot,
        )
        serializer = CompiledPromptSnapshotSerializer(snapshot)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def upgrades(self, request, pk=None):
        agent = self.get_object()
        try:
            previews = list_outdated_pins(agent=agent, actor=request.user)
        except UpgradePermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        return Response(UpgradePreviewSerializer(previews, many=True).data)

    @action(detail=True, methods=["post"], url_path="upgrades/apply")
    def apply_upgrades(self, request, pk=None):
        agent = self.get_object()
        serializer = UpgradeApplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        upgraded_pins = []
        try:
            with transaction.atomic():
                for selection in serializer.validated_data["upgrades"]:
                    pin = AgentResourcePin.objects.get(
                        id=selection["pin_id"],
                        agent=agent,
                    )
                    target = ResourceVersion.objects.get(id=selection["target_version_id"])
                    upgraded_pins.append(
                        apply_pin_upgrade(pin=pin, target_version=target, actor=request.user)
                    )
        except AgentResourcePin.DoesNotExist as exc:
            raise ValidationError({"upgrades": "Pin does not belong to this agent."}) from exc
        except ResourceVersion.DoesNotExist as exc:
            raise ValidationError({"upgrades": "Target resource version does not exist."}) from exc
        except UpgradePermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        except UpgradeValidationError as exc:
            raise ValidationError({"upgrades": str(exc)}) from exc
        except UpgradeConflictError as exc:
            raise UpgradeConflict(str(exc)) from exc

        return Response({"pins": AgentResourcePinSerializer(upgraded_pins, many=True).data})
