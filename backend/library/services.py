"""Service functions for creating and comparing versioned library resources."""

from dataclasses import dataclass
from difflib import unified_diff

from django.db import transaction

from accounts.models import Organization, Team
from core.permissions import user_can_access_org
from library.models import Resource, ResourceVersion


class ResourcePermissionError(PermissionError):
    pass


@dataclass(frozen=True)
class VersionDiff:
    from_version: int
    to_version: int
    diff: str


def _ensure_org_access(actor, organization: Organization) -> None:
    if not user_can_access_org(actor, organization):
        raise ResourcePermissionError("User cannot access this organization.")


def _ensure_team_belongs_to_org(team: Team | None, organization: Organization) -> None:
    if team is not None and team.organization_id != organization.id:
        raise ResourcePermissionError("Team does not belong to this organization.")


@transaction.atomic
def create_resource_with_version(
    *,
    actor,
    organization: Organization,
    resource_type: str,
    title: str,
    description: str,
    body: str,
    schema: dict,
    team: Team | None = None,
) -> Resource:
    _ensure_org_access(actor, organization)
    _ensure_team_belongs_to_org(team, organization)
    resource = Resource.objects.create(
        organization=organization,
        team=team,
        created_by=actor,
        resource_type=resource_type,
        title=title,
        description=description,
    )
    ResourceVersion.objects.create(
        resource=resource,
        version_number=1,
        body=body,
        schema=schema,
        change_summary="Initial version",
        created_by=actor,
    )
    return resource


@transaction.atomic
def create_resource_version(
    *,
    actor,
    resource: Resource,
    body: str,
    schema: dict,
    change_summary: str,
) -> ResourceVersion:
    _ensure_org_access(actor, resource.organization)
    locked_resource = Resource.objects.select_for_update().get(pk=resource.pk)
    latest = locked_resource.versions.order_by("-version_number").first()
    next_number = 1 if latest is None else latest.version_number + 1
    return ResourceVersion.objects.create(
        resource=locked_resource,
        version_number=next_number,
        body=body,
        schema=schema,
        change_summary=change_summary,
        created_by=actor,
    )


def build_version_diff(
    *,
    old_version: ResourceVersion,
    new_version: ResourceVersion,
) -> VersionDiff:
    old_lines = old_version.body.splitlines(keepends=True)
    new_lines = new_version.body.splitlines(keepends=True)
    diff_text = "".join(
        unified_diff(
            old_lines,
            new_lines,
            fromfile=f"v{old_version.version_number}",
            tofile=f"v{new_version.version_number}",
        )
    )
    return VersionDiff(
        from_version=old_version.version_number,
        to_version=new_version.version_number,
        diff=diff_text,
    )
