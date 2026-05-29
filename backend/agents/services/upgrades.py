"""Assisted upgrade services for explicit agent resource pin changes."""

from django.db import transaction

from agents.models import AgentResourcePin
from core.permissions import user_can_access_org
from library.models import ResourceVersion
from library.services import build_version_diff


class UpgradePermissionError(PermissionError):
    pass


class UpgradeValidationError(ValueError):
    pass


class UpgradeConflictError(ValueError):
    pass


def list_outdated_pins(*, agent, actor) -> list[dict]:
    if not user_can_access_org(actor, agent.organization):
        raise UpgradePermissionError("User cannot inspect this agent.")

    rows = []
    pins = agent.resource_pins.select_related("resource_version__resource").order_by(
        "sort_order",
        "id",
    )
    for pin in pins:
        current = pin.resource_version
        resource = current.resource
        latest = resource.latest_version
        if latest is None or latest.version_number <= current.version_number:
            continue

        diff = build_version_diff(old_version=current, new_version=latest)
        rows.append(
            {
                "pin_id": pin.id,
                "resource_id": resource.id,
                "resource_title": resource.title,
                "resource_type": resource.resource_type,
                "current_version_id": current.id,
                "latest_version_id": latest.id,
                "diff": {
                    "from_version": diff.from_version,
                    "to_version": diff.to_version,
                    "summary": latest.change_summary,
                    "unified_diff": diff.diff,
                },
            }
        )
    return rows


@transaction.atomic
def apply_pin_upgrade(*, pin, target_version, actor) -> AgentResourcePin:
    locked_pin = (
        AgentResourcePin.objects.select_for_update()
        .select_related("agent__organization", "resource_version__resource")
        .get(pk=pin.pk)
    )
    target = ResourceVersion.objects.select_related("resource").get(pk=target_version.pk)
    agent = locked_pin.agent

    if not user_can_access_org(actor, agent.organization):
        raise UpgradePermissionError("User cannot upgrade this agent.")
    if target.resource_id != locked_pin.resource_version.resource_id:
        raise UpgradeValidationError("Target version must belong to the same resource.")
    if target.resource.organization_id != agent.organization_id:
        raise UpgradePermissionError("Target version is outside the agent organization.")
    if target.version_number <= locked_pin.resource_version.version_number:
        raise UpgradeConflictError("Target version must be newer than the current pin.")

    locked_pin.resource_version = target
    locked_pin.save(update_fields=["resource_version", "updated_at"])
    return locked_pin
