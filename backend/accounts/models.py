"""Organization, team, and membership models for tenant scoping."""

import uuid

from django.contrib.auth.models import User
from django.db import models

from core.models import TimeStampedModel


class Organization(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    slug = models.SlugField(unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Team(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, related_name="teams", on_delete=models.CASCADE)
    name = models.CharField(max_length=160)
    slug = models.SlugField()

    class Meta:
        unique_together = [("organization", "slug")]
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.organization.slug}/{self.slug}"


class Membership(TimeStampedModel):
    class Role(models.TextChoices):
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Admin"
        EDITOR = "editor", "Editor"
        VIEWER = "viewer", "Viewer"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, related_name="memberships", on_delete=models.CASCADE)
    organization = models.ForeignKey(
        Organization,
        related_name="memberships",
        on_delete=models.CASCADE,
    )
    team = models.ForeignKey(
        Team,
        related_name="memberships",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.VIEWER)

    class Meta:
        unique_together = [("user", "organization", "team")]

    def __str__(self) -> str:
        team_slug = self.team.slug if self.team else "org"
        return f"{self.user.username}:{self.organization.slug}:{team_slug}:{self.role}"
