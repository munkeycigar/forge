"""Models for tracked CLI-backed AI authoring jobs."""

import uuid

from django.contrib.auth.models import User
from django.db import models

from accounts.models import Organization
from core.models import TimeStampedModel


class AiAuthoringJob(TimeStampedModel):
    class JobType(models.TextChoices):
        GENERATE_AGENT = "generate_agent", "Generate Agent"
        EXPAND_RESOURCE = "expand_resource", "Expand Resource"

    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        Organization,
        related_name="ai_authoring_jobs",
        on_delete=models.CASCADE,
    )
    created_by = models.ForeignKey(
        User,
        related_name="ai_authoring_jobs",
        on_delete=models.PROTECT,
    )
    job_type = models.CharField(max_length=40, choices=JobType.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.QUEUED)
    input = models.JSONField(default=dict, blank=True)
    result = models.JSONField(default=None, blank=True, null=True)
    error = models.TextField(blank=True, null=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "job_type"], name="ai_job_org_type_idx"),
            models.Index(fields=["status", "created_at"], name="ai_job_status_created_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.job_type}:{self.status}:{self.id}"
