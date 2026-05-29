"""Models for tenant-owned library resources and immutable versions."""

import uuid

from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.db import models

from accounts.models import Organization, Team
from core.models import TimeStampedModel


class Resource(TimeStampedModel):
    class ResourceType(models.TextChoices):
        SKILL = "skill", "Skill"
        RULESET = "ruleset", "Ruleset"
        TOOL = "tool", "Tool"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        Organization,
        related_name="resources",
        on_delete=models.CASCADE,
    )
    team = models.ForeignKey(
        Team,
        related_name="resources",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    created_by = models.ForeignKey(
        User,
        related_name="created_resources",
        on_delete=models.PROTECT,
    )
    resource_type = models.CharField(max_length=20, choices=ResourceType.choices)
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["resource_type", "title"]
        indexes = [
            models.Index(fields=["organization", "resource_type"], name="lib_resource_org_type_idx")
        ]

    def __str__(self) -> str:
        return f"{self.resource_type}:{self.title}"

    @property
    def latest_version(self):
        return self.versions.order_by("-version_number").first()


class ResourceVersion(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    resource = models.ForeignKey(Resource, related_name="versions", on_delete=models.CASCADE)
    version_number = models.PositiveIntegerField()
    body = models.TextField(blank=True)
    schema = models.JSONField(default=dict, blank=True)
    change_summary = models.TextField(blank=True)
    created_by = models.ForeignKey(
        User,
        related_name="created_resource_versions",
        on_delete=models.PROTECT,
    )

    class Meta:
        unique_together = [("resource", "version_number")]
        ordering = ["resource_id", "-version_number"]

    def __str__(self) -> str:
        return f"{self.resource_id}@v{self.version_number}"

    def save(self, *args, **kwargs):
        if not self._state.adding and ResourceVersion.objects.filter(pk=self.pk).exists():
            raise ValidationError("Resource versions are immutable after creation.")
        super().save(*args, **kwargs)
