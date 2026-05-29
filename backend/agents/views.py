"""Tenant-filtered API views for agent manifests and prompt compilation."""

from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from agents.models import Agent, CompiledPromptSnapshot
from agents.serializers import AgentSerializer, CompiledPromptSnapshotSerializer
from agents.services.compiler import (
    CompileManifestError,
    CompilePermissionError,
    compile_agent_prompt,
)
from core.permissions import filter_org_queryset_for_user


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
