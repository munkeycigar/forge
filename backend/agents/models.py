"""Models for tenant-owned agent manifests, exact pins, and prompt snapshots."""

import uuid

from django.contrib.auth.models import User
from django.db import models

from accounts.models import Organization, Team
from core.models import TimeStampedModel
from library.models import ResourceVersion


class Agent(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, related_name="agents", on_delete=models.CASCADE)
    team = models.ForeignKey(
        Team,
        related_name="agents",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    created_by = models.ForeignKey(User, related_name="created_agents", on_delete=models.PROTECT)
    title = models.CharField(max_length=180)
    role = models.TextField()
    instructions = models.TextField(blank=True)
    canvas_layout = models.JSONField(default=dict, blank=True)
    compilation_settings = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["title"]
        indexes = [models.Index(fields=["organization", "title"], name="agent_org_title_idx")]

    def __str__(self) -> str:
        return self.title


class AgentResourcePin(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agent = models.ForeignKey(Agent, related_name="resource_pins", on_delete=models.CASCADE)
    resource_version = models.ForeignKey(
        ResourceVersion,
        related_name="agent_pins",
        on_delete=models.PROTECT,
    )
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "resource_version_id", "id"]
        unique_together = [("agent", "resource_version")]
        indexes = [models.Index(fields=["agent", "sort_order"], name="pin_agent_sort_idx")]

    def __str__(self) -> str:
        return f"{self.agent_id}:{self.resource_version_id}"


class CompiledPromptSnapshot(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agent = models.ForeignKey(
        Agent,
        related_name="compiled_prompt_snapshots",
        on_delete=models.CASCADE,
    )
    created_by = models.ForeignKey(
        User,
        related_name="compiled_prompt_snapshots",
        on_delete=models.PROTECT,
    )
    compiled_prompt = models.TextField()
    source_version_ids = models.JSONField(default=list)
    manifest_snapshot = models.JSONField(default=dict)
    artifacts = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["agent", "created_at"], name="prompt_agent_created_idx")]

    def __str__(self) -> str:
        return f"{self.agent_id}@{self.created_at:%Y-%m-%d %H:%M:%S}"
