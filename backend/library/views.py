"""Tenant-filtered API views for versioned library resources."""

from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from core.permissions import filter_org_queryset_for_user
from library.models import Resource
from library.serializers import (
    ResourceCreateSerializer,
    ResourceSerializer,
    ResourceVersionCreateSerializer,
    ResourceVersionSerializer,
)
from library.services import (
    ResourcePermissionError,
    create_resource_version,
    create_resource_with_version,
)


class ResourceViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = ResourceSerializer

    def get_queryset(self):
        return filter_org_queryset_for_user(
            Resource.objects.select_related("organization", "team", "created_by").prefetch_related(
                "versions"
            ),
            self.request.user,
        )

    def create(self, request, *args, **kwargs):
        serializer = ResourceCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            resource = create_resource_with_version(
                actor=request.user,
                organization=serializer.validated_data["organization"],
                team=serializer.validated_data.get("team"),
                resource_type=serializer.validated_data["resource_type"],
                title=serializer.validated_data["title"],
                description=serializer.validated_data["description"],
                body=serializer.validated_data["body"],
                schema=serializer.validated_data["schema"],
            )
        except ResourcePermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        return Response(ResourceSerializer(resource).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"])
    def versions(self, request, pk=None):
        resource = self.get_object()
        if request.method == "GET":
            versions = resource.versions.order_by("-version_number")
            return Response(ResourceVersionSerializer(versions, many=True).data)

        serializer = ResourceVersionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            version = create_resource_version(
                actor=request.user,
                resource=resource,
                body=serializer.validated_data["body"],
                schema=serializer.validated_data["schema"],
                change_summary=serializer.validated_data["change_summary"],
            )
        except ResourcePermissionError as exc:
            raise PermissionDenied(str(exc)) from exc
        return Response(ResourceVersionSerializer(version).data, status=status.HTTP_201_CREATED)
