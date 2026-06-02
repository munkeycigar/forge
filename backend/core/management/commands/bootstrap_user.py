"""Provision the production admin login from environment variables.

The dev seed account (``forge`` / ``forge`` from ``seed_starter_library``) is for
local development only. In production the login is provisioned here from the env
file, so no credentials are baked into the image or committed to source.

Environment variables:
    FORGE_ADMIN_USERNAME   required; the login username
    FORGE_ADMIN_PASSWORD   required; the login password (env is source of truth)
    FORGE_ADMIN_EMAIL      optional; defaults to ""
    FORGE_ADMIN_ORG        optional; organization name (default "Forge")
    FORGE_ADMIN_SUPERUSER  optional; "true"/"false" (default "true")
    FORGE_SEED_STARTER     optional; seed starter library into the org
                           ("true"/"false", default "true")

If username or password is unset the command is a safe no-op, so it can run on
every container start. It is idempotent: re-running updates the password and
flags to match the environment.
"""

import os

from django.contrib.auth.models import User
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from accounts.models import Membership, Organization


def _env_flag(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


class Command(BaseCommand):
    help = "Provision the production admin account and organization from environment variables."

    @transaction.atomic
    def handle(self, *args, **options):
        username = os.getenv("FORGE_ADMIN_USERNAME", "").strip()
        password = os.getenv("FORGE_ADMIN_PASSWORD", "")
        if not username or not password:
            self.stdout.write(
                "FORGE_ADMIN_USERNAME / FORGE_ADMIN_PASSWORD not set; skipping admin bootstrap."
            )
            return

        email = os.getenv("FORGE_ADMIN_EMAIL", "").strip()
        org_name = os.getenv("FORGE_ADMIN_ORG", "Forge").strip() or "Forge"
        is_superuser = _env_flag("FORGE_ADMIN_SUPERUSER", "true")

        user, created = User.objects.get_or_create(username=username, defaults={"email": email})
        if email:
            user.email = email
        user.set_password(password)
        user.is_staff = is_superuser
        user.is_superuser = is_superuser
        user.save()

        organization = Organization.objects.filter(name=org_name).first()
        if organization is None:
            organization = Organization.objects.create(
                name=org_name, slug=self._unique_slug(org_name)
            )
        Membership.objects.get_or_create(
            user=user,
            organization=organization,
            team=None,
            defaults={"role": Membership.Role.OWNER},
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"{'Created' if created else 'Updated'} admin '{username}' "
                f"(superuser={is_superuser}) in organization '{organization.name}'."
            )
        )

        if _env_flag("FORGE_SEED_STARTER", "true"):
            call_command(
                "seed_starter_library", user=username, org=org_name, allow_prod=True, verbosity=0
            )
            self.stdout.write(self.style.SUCCESS(f"Seeded starter library into '{organization.name}'."))

    def _unique_slug(self, name: str) -> str:
        base = slugify(name) or "org"
        slug = base
        suffix = 1
        while Organization.objects.filter(slug=slug).exists():
            suffix += 1
            slug = f"{base}-{suffix}"
        return slug
