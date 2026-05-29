"""API views for CLI-backed AI authoring jobs."""

from django.conf import settings
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from ai_authoring.models import AiAuthoringJob
from ai_authoring.providers import CliProvider
from ai_authoring.serializers import (
    AiAuthoringJobSerializer,
    ExpandResourceRequestSerializer,
    GenerateAgentRequestSerializer,
)
from ai_authoring.services import (
    AiAuthoringPermissionError,
    run_expand_resource_job,
    run_generate_agent_job,
)
from core.permissions import filter_org_queryset_for_user


class AiProviderMixin:
    def build_provider(self) -> CliProvider:
        return CliProvider(
            command=settings.AI_CLI_COMMAND,
            timeout_seconds=settings.AI_CLI_TIMEOUT_SECONDS,
        )


class GenerateAgentView(AiProviderMixin, APIView):
    def post(self, request):
        serializer = GenerateAgentRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            job = run_generate_agent_job(
                actor=request.user,
                organization=serializer.validated_data["organization"],
                intent=serializer.validated_data["intent"],
                provider=self.build_provider(),
            )
        except AiAuthoringPermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        return Response(AiAuthoringJobSerializer(job).data, status=status.HTTP_201_CREATED)


class ExpandResourceView(AiProviderMixin, APIView):
    def post(self, request):
        serializer = ExpandResourceRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            job = run_expand_resource_job(
                actor=request.user,
                resource=serializer.validated_data["resource"],
                instruction=serializer.validated_data["instruction"],
                provider=self.build_provider(),
            )
        except AiAuthoringPermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        return Response(AiAuthoringJobSerializer(job).data, status=status.HTTP_201_CREATED)


class AiAuthoringJobDetailView(generics.RetrieveAPIView):
    serializer_class = AiAuthoringJobSerializer

    def get_queryset(self):
        return filter_org_queryset_for_user(AiAuthoringJob.objects.all(), self.request.user)
