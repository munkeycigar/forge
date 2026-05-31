# Auth Onboarding and Builder Write Suite Implementation Plan

> **For executing agents:** Apply the `subagent-driven-development` skill (recommended) or `executing-plans` skill to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add JWT auth with copyable invite onboarding and wire the full Forge builder write suite so signed-in users can create, edit, pin, compile, upgrade, and save AI-generated work.

**Architecture:** Keep Django as the source of truth for identity, tenancy, authorization, resources, agents, compilation, upgrades, and AI authoring. Replace DRF session/basic auth with Simple JWT access tokens while storing refresh tokens in an HttpOnly cookie. Keep frontend writes centralized through the typed API client and Redux slices; after successful writes, re-fetch affected data so the library, canvas, editor, compile preview, and upgrade panel stay consistent.

**Tech Stack:** Django 5, Django REST Framework, `djangorestframework-simplejwt`, PostgreSQL, Next.js App Router, React, TypeScript, MUI, Redux Toolkit, React Flow, pytest, Vitest.

**Relevant Alfreds agents:** coding owns implementation tasks; testing owns regression coverage and QA verification; code_review owns API/auth/tenant invariants; ui_ux owns builder interaction polish; qa owns end-to-end workflow checks.

---

## File Structure Map

- `backend/pyproject.toml` - add Simple JWT backend dependency.
- `backend/forge/settings.py` - switch DRF authentication to JWT, add refresh-cookie settings, blacklist app, CORS credentials, and token lifetimes.
- `backend/forge/urls.py` - include account auth/invite routes.
- `backend/accounts/models.py` - add copyable invite model.
- `backend/accounts/auth_tokens.py` - create access-token payloads and set/delete refresh cookies.
- `backend/accounts/invites.py` - create, hash, resolve, and accept invite tokens.
- `backend/accounts/serializers.py` - add user/auth/invite serializers while keeping tenancy serializers.
- `backend/accounts/views.py` - add signup, login, refresh, logout, me, invite create/preview/accept views.
- `backend/accounts/urls.py` - route auth and invite endpoints.
- `backend/accounts/migrations/0002_invite.py` - generated from the invite model.
- `backend/tests/test_auth_api.py` - auth and refresh-cookie API coverage.
- `backend/tests/test_invites_api.py` - invite permissions, preview, acceptance, expiry, and reuse coverage.
- `backend/tests/test_jwt_protected_endpoints.py` - prove protected endpoints require bearer tokens and preserve tenant filtering.
- `frontend/src/lib/api/authToken.ts` - in-memory access token storage.
- `frontend/src/lib/api/types.ts` - auth, invite, resource write, agent write, compile, upgrade, and AI draft-save types.
- `frontend/src/lib/api/client.ts` - authenticated fetch, refresh retry, and write helpers.
- `frontend/src/store/authSlice.ts` - auth restoration, login, signup, logout, and invite acceptance state.
- `frontend/src/store/builderSlice.ts` - builder write thunks for resources, agents, pins, compile, upgrades, and AI draft save.
- `frontend/src/store/store.ts` - register auth reducer.
- `frontend/src/components/auth/RequireAuth.tsx` - client-side auth gate for `/builder`.
- `frontend/src/app/login/page.tsx`, `frontend/src/app/signup/page.tsx`, `frontend/src/app/invite/[token]/page.tsx` - onboarding screens.
- `frontend/src/app/guide/page.tsx` - in-app usage guide.
- `frontend/src/app/builder/page.tsx` - wrap the builder with `RequireAuth`.
- `frontend/src/components/layout/ForgeShell.tsx` - guide link, logout, create-agent action, compile panel layout, and write callbacks.
- `frontend/src/components/library/ResourceLibrary.tsx` - new resource form and pin action.
- `frontend/src/components/library/ResourceDialog.tsx` - create-resource modal.
- `frontend/src/components/editor/SidePanelEditor.tsx` - editable agent fields, resource version creation, pin remove/reorder controls.
- `frontend/src/components/editor/NewAgentDialog.tsx` - create-agent modal.
- `frontend/src/components/compile/CompilePanel.tsx` - compile preview and error surface.
- `frontend/src/components/upgrades/UpgradePanel.tsx` - fetch/apply selected upgrades.
- `frontend/src/components/ai/AuthoringPanel.tsx` - save generated agent draft as real resources and an agent; refresh after resource expansion.
- `frontend/src/**/*.test.ts` and `frontend/src/**/*.test.tsx` - frontend API/slice/component coverage.
- `API.md`, `ARCHITECTURE.md`, `CLAUDE*.md`, `docs/features/*.md`, `docs/guides/getting-started.md`, `docs/CHANGELOG.md` - keep contracts, architecture, agent context, user docs, and release notes current.

---

### Task 1: Backend JWT Dependency and Settings Foundation

**Files:**
- Modify: `backend/pyproject.toml`
- Modify: `backend/forge/settings.py`
- Create: `backend/tests/test_auth_settings.py`

**Assigned agent:** coding

- [ ] **Step 1: Write the failing settings test**

Create `backend/tests/test_auth_settings.py`:

```python
"""Tests for JWT authentication settings."""

from datetime import timedelta

from django.conf import settings


def test_rest_framework_uses_jwt_authentication_only():
    assert settings.REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"] == [
        "rest_framework_simplejwt.authentication.JWTAuthentication"
    ]


def test_refresh_cookie_and_token_lifetimes_are_configured():
    assert settings.FORGE_REFRESH_COOKIE_NAME == "forge_refresh"
    assert settings.FORGE_REFRESH_COOKIE_PATH == "/api/auth/"
    assert settings.FORGE_REFRESH_COOKIE_SAMESITE == "Lax"
    assert settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"] == timedelta(minutes=15)
    assert settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"] == timedelta(days=14)
    assert settings.SIMPLE_JWT["ROTATE_REFRESH_TOKENS"] is True
    assert settings.SIMPLE_JWT["BLACKLIST_AFTER_ROTATION"] is True
```

- [ ] **Step 2: Run the failing test**

Run:

```bash
cd backend && python -m pytest tests/test_auth_settings.py -q
```

Expected: FAIL because `rest_framework_simplejwt` is not installed/configured and the Forge refresh-cookie settings do not exist.

- [ ] **Step 3: Add Simple JWT dependency**

In `backend/pyproject.toml`, add the dependency in `[project].dependencies`:

```toml
  "djangorestframework-simplejwt>=5.3,<6.0",
```

Run after editing dependencies:

```bash
cd backend && python -m pip install -e ".[dev]"
```

- [ ] **Step 4: Update Django settings**

In `backend/forge/settings.py`, add `timedelta` import:

```python
from datetime import timedelta
```

Add Simple JWT blacklist app after `rest_framework`:

```python
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
```

Replace `REST_FRAMEWORK` with:

```python
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
}
```

Add refresh-cookie and Simple JWT settings below `REST_FRAMEWORK`:

```python
FORGE_REFRESH_COOKIE_NAME = os.getenv("FORGE_REFRESH_COOKIE_NAME", "forge_refresh")
FORGE_REFRESH_COOKIE_PATH = os.getenv("FORGE_REFRESH_COOKIE_PATH", "/api/auth/")
FORGE_REFRESH_COOKIE_SAMESITE = os.getenv("FORGE_REFRESH_COOKIE_SAMESITE", "Lax")
FORGE_REFRESH_COOKIE_SECURE = (
    os.getenv("FORGE_REFRESH_COOKIE_SECURE", "false" if DEBUG else "true").lower() == "true"
)

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
}
```

Add CORS credentials below `CORS_ALLOWED_ORIGINS`:

```python
CORS_ALLOW_CREDENTIALS = True
```

- [ ] **Step 5: Verify settings pass**

Run:

```bash
cd backend && python -m pytest tests/test_auth_settings.py -q
```

Expected: PASS.

- [ ] **Step 6: Run Django checks**

Run:

```bash
cd backend && python manage.py check
```

Expected: `System check identified no issues`.

- [ ] **Step 7: Commit**

```bash
git add backend/pyproject.toml backend/forge/settings.py backend/tests/test_auth_settings.py
git commit -m "feat: configure jwt authentication foundation"
```

---

### Task 2: Backend Auth API

**Files:**
- Create: `backend/accounts/auth_tokens.py`
- Modify: `backend/accounts/serializers.py`
- Modify: `backend/accounts/views.py`
- Create: `backend/accounts/urls.py`
- Modify: `backend/forge/urls.py`
- Create: `backend/tests/test_auth_api.py`

**Assigned agent:** coding

- [ ] **Step 1: Write failing auth API tests**

Create `backend/tests/test_auth_api.py`:

```python
"""Tests for JWT auth and onboarding API endpoints."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from accounts.models import Membership, Organization


@pytest.mark.django_db
def test_signup_creates_user_org_owner_membership_and_refresh_cookie():
    client = APIClient()

    response = client.post(
        "/api/auth/signup/",
        {
            "email": "Ada@example.com",
            "password": "correct horse battery staple",
            "name": "Ada Lovelace",
            "organizationName": "Analytical Engines",
        },
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["access"]
    assert payload["user"]["email"] == "ada@example.com"
    assert payload["user"]["name"] == "Ada Lovelace"
    membership = payload["user"]["memberships"][0]
    assert membership["role"] == Membership.Role.OWNER
    assert membership["organization"]["name"] == "Analytical Engines"
    assert "forge_refresh" in response.cookies
    assert response.cookies["forge_refresh"]["httponly"]
    assert response.cookies["forge_refresh"]["samesite"] == "Lax"

    user = User.objects.get(email="ada@example.com")
    assert user.username == "ada@example.com"
    assert user.memberships.get().organization.name == "Analytical Engines"


@pytest.mark.django_db
def test_signup_rejects_duplicate_email_case_insensitively():
    User.objects.create_user(username="ada@example.com", email="ada@example.com", password="password")
    client = APIClient()

    response = client.post(
        "/api/auth/signup/",
        {
            "email": "ADA@example.com",
            "password": "correct horse battery staple",
            "organizationName": "Duplicate Org",
        },
        format="json",
    )

    assert response.status_code == 400
    assert "email" in response.json()


@pytest.mark.django_db
def test_login_refresh_me_and_logout_flow():
    user = User.objects.create_user(
        username="grace@example.com",
        email="grace@example.com",
        password="password12345",
        first_name="Grace Hopper",
    )
    org = Organization.objects.create(name="Compiler Guild", slug="compiler-guild")
    Membership.objects.create(user=user, organization=org, role=Membership.Role.ADMIN)
    client = APIClient()

    login_response = client.post(
        "/api/auth/login/",
        {"email": "GRACE@example.com", "password": "password12345"},
        format="json",
    )
    assert login_response.status_code == 200
    access = login_response.json()["access"]
    assert AccessToken(access)["user_id"] == user.id
    client.cookies["forge_refresh"] = login_response.cookies["forge_refresh"].value

    me_response = client.get("/api/auth/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert me_response.status_code == 200
    assert me_response.json()["user"]["memberships"][0]["organization"]["slug"] == "compiler-guild"

    refresh_response = client.post("/api/auth/refresh/", {}, format="json")
    assert refresh_response.status_code == 200
    assert refresh_response.json()["access"]
    assert "forge_refresh" in refresh_response.cookies

    logout_response = client.post("/api/auth/logout/", {}, format="json")
    assert logout_response.status_code == 204
    assert logout_response.cookies["forge_refresh"].value == ""
```

- [ ] **Step 2: Run the failing auth API tests**

Run:

```bash
cd backend && python -m pytest tests/test_auth_api.py -q
```

Expected: FAIL with route import or `404` errors for `/api/auth/*`.

- [ ] **Step 3: Add token helper module**

Create `backend/accounts/auth_tokens.py`:

```python
"""JWT response helpers for Forge auth endpoints."""

from django.conf import settings
from django.contrib.auth.models import User
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken


def build_token_pair(user: User) -> tuple[str, str]:
    refresh = RefreshToken.for_user(user)
    return str(refresh.access_token), str(refresh)


def set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(
        settings.FORGE_REFRESH_COOKIE_NAME,
        refresh_token,
        httponly=True,
        secure=settings.FORGE_REFRESH_COOKIE_SECURE,
        samesite=settings.FORGE_REFRESH_COOKIE_SAMESITE,
        path=settings.FORGE_REFRESH_COOKIE_PATH,
    )


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.FORGE_REFRESH_COOKIE_NAME,
        path=settings.FORGE_REFRESH_COOKIE_PATH,
        samesite=settings.FORGE_REFRESH_COOKIE_SAMESITE,
    )
```

- [ ] **Step 4: Add auth serializers**

Extend `backend/accounts/serializers.py` with these imports:

```python
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.utils.text import slugify
```

Add these serializers below `MembershipSerializer`:

```python
class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    memberships = MembershipSerializer(many=True, read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "name", "memberships"]

    def get_name(self, user: User) -> str:
        return user.get_full_name() or user.username


class AuthResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    user = UserSerializer()


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _unique_organization_slug(name: str) -> str:
    base = slugify(name).strip("-")[:48] or "organization"
    slug = base
    counter = 2
    while Organization.objects.filter(slug=slug).exists():
        slug = f"{base}-{counter}"
        counter += 1
    return slug


class SignupSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    name = serializers.CharField(required=False, allow_blank=True, default="")
    organizationName = serializers.CharField(max_length=160)

    def validate_email(self, value: str) -> str:
        email = _normalize_email(value)
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    def create(self, validated_data):
        email = validated_data["email"]
        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data["password"],
            first_name=validated_data.get("name", "").strip(),
        )
        organization_name = validated_data["organizationName"].strip()
        organization = Organization.objects.create(
            name=organization_name,
            slug=_unique_organization_slug(organization_name),
        )
        Membership.objects.create(
            user=user,
            organization=organization,
            role=Membership.Role.OWNER,
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = _normalize_email(attrs["email"])
        user = authenticate(username=email, password=attrs["password"])
        if user is None:
            raise serializers.ValidationError({"detail": "Invalid email or password."})
        attrs["user"] = user
        return attrs
```

- [ ] **Step 5: Add auth views**

Replace `backend/accounts/views.py` with:

```python
"""Tenancy and auth API views."""

from django.conf import settings
from django.contrib.auth.models import User
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from accounts.auth_tokens import build_token_pair, clear_refresh_cookie, set_refresh_cookie
from accounts.serializers import (
    AuthResponseSerializer,
    LoginSerializer,
    MembershipSerializer,
    SignupSerializer,
    UserSerializer,
)


class TenancyContextView(APIView):
    def get(self, request):
        memberships = (
            request.user.memberships.select_related("organization", "team")
            .order_by("organization__name", "team__name")
        )
        return Response({"memberships": MembershipSerializer(memberships, many=True).data})


def auth_response_for_user(user: User, status_code: int) -> Response:
    access, refresh = build_token_pair(user)
    response = Response(
        AuthResponseSerializer({"access": access, "user": user}).data,
        status=status_code,
    )
    set_refresh_cookie(response, refresh)
    return response


class SignupView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return auth_response_for_user(user, status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return auth_response_for_user(serializer.validated_data["user"], status.HTTP_200_OK)


class RefreshView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.FORGE_REFRESH_COOKIE_NAME)
        if not raw_refresh:
            return Response({"detail": "Refresh token cookie is missing."}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            old_refresh = RefreshToken(raw_refresh)
            user_id = old_refresh[api_settings.USER_ID_CLAIM]
            user = User.objects.get(pk=user_id, is_active=True)
            outstanding = OutstandingToken.objects.filter(jti=old_refresh["jti"]).first()
            if outstanding is not None:
                BlacklistedToken.objects.get_or_create(token=outstanding)
        except (TokenError, User.DoesNotExist):
            return Response({"detail": "Refresh token is invalid."}, status=status.HTTP_401_UNAUTHORIZED)

        return auth_response_for_user(user, status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.FORGE_REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                refresh = RefreshToken(raw_refresh)
                outstanding = OutstandingToken.objects.filter(jti=refresh["jti"]).first()
                if outstanding is not None:
                    BlacklistedToken.objects.get_or_create(token=outstanding)
            except TokenError:
                pass
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        return response


class MeView(APIView):
    def get(self, request):
        return Response({"user": UserSerializer(request.user).data})
```

- [ ] **Step 6: Add auth URLs**

Create `backend/accounts/urls.py`:

```python
"""URL routes for account auth and onboarding APIs."""

from django.urls import path

from accounts.views import LoginView, LogoutView, MeView, RefreshView, SignupView

urlpatterns = [
    path("auth/signup/", SignupView.as_view(), name="auth-signup"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
]
```

Modify `backend/forge/urls.py` so `urlpatterns` includes account URLs before router URLs:

```python
    path("api/", include("accounts.urls")),
    path("api/", include(router.urls)),
```

- [ ] **Step 7: Verify auth API tests pass**

Run:

```bash
cd backend && python -m pytest tests/test_auth_api.py -q
```

Expected: PASS.

- [ ] **Step 8: Run existing tenant tests**

Run:

```bash
cd backend && python -m pytest tests/test_tenancy.py tests/test_library_resources.py tests/test_agent_compiler.py tests/test_assisted_upgrades.py -q
```

Expected: PASS. Existing tests use `force_authenticate`, which remains valid for API tests.

- [ ] **Step 9: Commit**

```bash
git add backend/accounts/auth_tokens.py backend/accounts/serializers.py backend/accounts/views.py backend/accounts/urls.py backend/forge/urls.py backend/tests/test_auth_api.py
git commit -m "feat: add jwt auth endpoints"
```

---

### Task 3: Backend Copyable Invite Links

**Files:**
- Modify: `backend/accounts/models.py`
- Create: `backend/accounts/invites.py`
- Modify: `backend/accounts/serializers.py`
- Modify: `backend/accounts/views.py`
- Modify: `backend/accounts/urls.py`
- Create: `backend/accounts/migrations/0002_invite.py`
- Create: `backend/tests/test_invites_api.py`

**Assigned agent:** coding

- [ ] **Step 1: Write failing invite API tests**

Create `backend/tests/test_invites_api.py`:

```python
"""Tests for copyable invite links."""

from datetime import timedelta

import pytest
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Invite, Membership, Organization, Team


def create_member(email: str, role: str):
    user = User.objects.create_user(username=email, email=email, password="password12345")
    organization = Organization.objects.create(name=f"{email} Org", slug=email.split("@")[0])
    Membership.objects.create(user=user, organization=organization, role=role)
    return user, organization


@pytest.mark.django_db
def test_owner_creates_copyable_invite_link():
    owner, organization = create_member("owner@example.com", Membership.Role.OWNER)
    client = APIClient()
    client.force_authenticate(user=owner)

    response = client.post(
        "/api/invites/",
        {"organizationId": str(organization.id), "role": Membership.Role.EDITOR},
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["url"].startswith("/invite/")
    assert payload["token"]
    invite = Invite.objects.get()
    assert invite.organization == organization
    assert invite.role == Membership.Role.EDITOR
    assert invite.token_hash != payload["token"]


@pytest.mark.django_db
def test_viewer_cannot_create_invite():
    viewer, organization = create_member("viewer@example.com", Membership.Role.VIEWER)
    client = APIClient()
    client.force_authenticate(user=viewer)

    response = client.post(
        "/api/invites/",
        {"organizationId": str(organization.id), "role": Membership.Role.EDITOR},
        format="json",
    )

    assert response.status_code == 403


@pytest.mark.django_db
def test_invite_preview_and_new_user_acceptance():
    owner, organization = create_member("owner@example.com", Membership.Role.OWNER)
    team = Team.objects.create(organization=organization, name="Platform", slug="platform")
    client = APIClient()
    client.force_authenticate(user=owner)
    create_response = client.post(
        "/api/invites/",
        {
            "organizationId": str(organization.id),
            "teamId": str(team.id),
            "role": Membership.Role.EDITOR,
        },
        format="json",
    )
    token = create_response.json()["token"]

    public_client = APIClient()
    preview_response = public_client.get(f"/api/invites/{token}/")
    assert preview_response.status_code == 200
    assert preview_response.json()["organization"]["name"] == organization.name
    assert preview_response.json()["team"]["slug"] == "platform"

    accept_response = public_client.post(
        f"/api/invites/{token}/accept/",
        {
            "email": "new@example.com",
            "password": "password12345",
            "name": "New User",
        },
        format="json",
    )

    assert accept_response.status_code == 200
    assert accept_response.json()["access"]
    invited_user = User.objects.get(email="new@example.com")
    membership = invited_user.memberships.get()
    assert membership.organization == organization
    assert membership.team == team
    assert membership.role == Membership.Role.EDITOR
    assert Invite.objects.get().accepted_by == invited_user


@pytest.mark.django_db
def test_expired_invite_cannot_be_previewed_or_accepted():
    owner, organization = create_member("owner@example.com", Membership.Role.OWNER)
    client = APIClient()
    client.force_authenticate(user=owner)
    create_response = client.post(
        "/api/invites/",
        {
            "organizationId": str(organization.id),
            "role": Membership.Role.EDITOR,
            "expiresAt": (timezone.now() - timedelta(days=1)).isoformat(),
        },
        format="json",
    )
    token = create_response.json()["token"]

    public_client = APIClient()
    assert public_client.get(f"/api/invites/{token}/").status_code == 404
    assert public_client.post(f"/api/invites/{token}/accept/", {}, format="json").status_code == 404
```

- [ ] **Step 2: Run the failing invite tests**

Run:

```bash
cd backend && python -m pytest tests/test_invites_api.py -q
```

Expected: FAIL because the `Invite` model and `/api/invites/` routes do not exist.

- [ ] **Step 3: Add invite model**

In `backend/accounts/models.py`, add imports:

```python
from django.utils import timezone
```

Add the model after `Membership`:

```python
class Invite(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        Organization,
        related_name="invites",
        on_delete=models.CASCADE,
    )
    team = models.ForeignKey(
        Team,
        related_name="invites",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
    )
    role = models.CharField(max_length=20, choices=Membership.Role.choices)
    token_hash = models.CharField(max_length=64, unique=True)
    created_by = models.ForeignKey(User, related_name="created_invites", on_delete=models.PROTECT)
    accepted_by = models.ForeignKey(
        User,
        related_name="accepted_invites",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    accepted_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "created_at"], name="invite_org_created_idx"),
            models.Index(fields=["token_hash"], name="invite_token_hash_idx"),
        ]

    @property
    def is_available(self) -> bool:
        if self.accepted_at is not None or self.revoked_at is not None:
            return False
        if self.expires_at is not None and self.expires_at <= timezone.now():
            return False
        return True

    def __str__(self) -> str:
        return f"{self.organization.slug}:{self.role}:{self.created_at:%Y-%m-%d}"
```

- [ ] **Step 4: Add invite service helpers**

Create `backend/accounts/invites.py`:

```python
"""Copyable invite-link helpers."""

import hashlib
import secrets
from dataclasses import dataclass

from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from accounts.models import Invite, Membership, Organization, Team
from core.permissions import user_can_access_org


INVITE_TOKEN_BYTES = 32


@dataclass(frozen=True)
class CreatedInvite:
    invite: Invite
    token: str


def hash_invite_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def user_can_manage_invites(user: User, organization: Organization) -> bool:
    return Membership.objects.filter(
        user=user,
        organization=organization,
        team__isnull=True,
        role__in=[Membership.Role.OWNER, Membership.Role.ADMIN],
    ).exists()


def create_invite(
    *,
    actor: User,
    organization: Organization,
    role: str,
    team: Team | None = None,
    expires_at=None,
) -> CreatedInvite:
    if not user_can_manage_invites(actor, organization):
        raise PermissionDenied("Only organization owners and admins can create invites.")
    if team is not None and team.organization_id != organization.id:
        raise ValidationError({"teamId": "Team must belong to the organization."})
    token = secrets.token_urlsafe(INVITE_TOKEN_BYTES)
    invite = Invite.objects.create(
        organization=organization,
        team=team,
        role=role,
        token_hash=hash_invite_token(token),
        created_by=actor,
        expires_at=expires_at,
    )
    return CreatedInvite(invite=invite, token=token)


def get_available_invite_by_token(token: str) -> Invite:
    try:
        invite = Invite.objects.select_related("organization", "team").get(
            token_hash=hash_invite_token(token)
        )
    except Invite.DoesNotExist as exc:
        raise NotFound("Invite not found.") from exc
    if not invite.is_available:
        raise NotFound("Invite not found.")
    return invite


@transaction.atomic
def accept_invite(*, invite: Invite, user: User) -> Membership:
    locked_invite = Invite.objects.select_for_update().get(pk=invite.pk)
    if not locked_invite.is_available:
        raise ValidationError({"invite": "Invite is no longer available."})
    membership, _ = Membership.objects.update_or_create(
        user=user,
        organization=locked_invite.organization,
        team=locked_invite.team,
        defaults={"role": locked_invite.role},
    )
    locked_invite.accepted_by = user
    locked_invite.accepted_at = timezone.now()
    locked_invite.save(update_fields=["accepted_by", "accepted_at", "updated_at"])
    return membership


def ensure_invite_org_access(user: User, organization: Organization) -> None:
    if not user_can_access_org(user, organization):
        raise PermissionDenied("User cannot access this organization.")
```

- [ ] **Step 5: Add invite serializers**

Extend `backend/accounts/serializers.py` imports:

```python
from accounts.models import Invite, Membership, Organization, Team
```

Add serializers below `LoginSerializer`:

```python
class InviteCreateSerializer(serializers.Serializer):
    organizationId = serializers.PrimaryKeyRelatedField(
        source="organization",
        queryset=Organization.objects.all(),
    )
    teamId = serializers.PrimaryKeyRelatedField(
        source="team",
        queryset=Team.objects.select_related("organization").all(),
        required=False,
        allow_null=True,
    )
    role = serializers.ChoiceField(choices=Membership.Role.choices)
    expiresAt = serializers.DateTimeField(source="expires_at", required=False, allow_null=True)

    def validate(self, attrs):
        team = attrs.get("team")
        organization = attrs["organization"]
        if team is not None and team.organization_id != organization.id:
            raise serializers.ValidationError({"teamId": "Team must belong to the organization."})
        return attrs


class InvitePreviewSerializer(serializers.ModelSerializer):
    organization = OrganizationSerializer()
    team = TeamSerializer(allow_null=True)
    expiresAt = serializers.DateTimeField(source="expires_at", allow_null=True)

    class Meta:
        model = Invite
        fields = ["organization", "team", "role", "expiresAt"]


class InviteCreateResponseSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    token = serializers.CharField()
    url = serializers.CharField()
    organization = OrganizationSerializer()
    team = TeamSerializer(allow_null=True)
    role = serializers.CharField()
    expiresAt = serializers.DateTimeField(allow_null=True)


class InviteAcceptSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)
    password = serializers.CharField(required=False, min_length=8, write_only=True)
    name = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        request = self.context["request"]
        if request.user.is_authenticated:
            return attrs
        if not attrs.get("email") or not attrs.get("password"):
            raise serializers.ValidationError(
                {"email": "Email and password are required for new users."}
            )
        email = _normalize_email(attrs["email"])
        existing = User.objects.filter(email__iexact=email).first()
        if existing is not None:
            raise serializers.ValidationError(
                {"email": "Sign in before accepting an invite for an existing account."}
            )
        attrs["email"] = email
        return attrs

    def save(self):
        request = self.context["request"]
        if request.user.is_authenticated:
            return request.user
        return User.objects.create_user(
            username=self.validated_data["email"],
            email=self.validated_data["email"],
            password=self.validated_data["password"],
            first_name=self.validated_data.get("name", "").strip(),
        )
```

- [ ] **Step 6: Add invite views and URLs**

Extend `backend/accounts/views.py` imports:

```python
from accounts.invites import accept_invite, create_invite, get_available_invite_by_token
from accounts.serializers import (
    AuthResponseSerializer,
    InviteAcceptSerializer,
    InviteCreateResponseSerializer,
    InviteCreateSerializer,
    InvitePreviewSerializer,
    LoginSerializer,
    MembershipSerializer,
    SignupSerializer,
    UserSerializer,
)
```

Add views below `MeView`:

```python
class InviteCreateView(APIView):
    def post(self, request):
        serializer = InviteCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = create_invite(actor=request.user, **serializer.validated_data)
        invite = created.invite
        payload = {
            "id": invite.id,
            "token": created.token,
            "url": f"/invite/{created.token}",
            "organization": invite.organization,
            "team": invite.team,
            "role": invite.role,
            "expiresAt": invite.expires_at,
        }
        return Response(InviteCreateResponseSerializer(payload).data, status=status.HTTP_201_CREATED)


class InvitePreviewView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        invite = get_available_invite_by_token(token)
        return Response(InvitePreviewSerializer(invite).data)


class InviteAcceptView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, token):
        invite = get_available_invite_by_token(token)
        serializer = InviteAcceptSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        accept_invite(invite=invite, user=user)
        return auth_response_for_user(user, status.HTTP_200_OK)
```

Update `backend/accounts/urls.py`:

```python
from accounts.views import (
    InviteAcceptView,
    InviteCreateView,
    InvitePreviewView,
    LoginView,
    LogoutView,
    MeView,
    RefreshView,
    SignupView,
)

urlpatterns = [
    path("auth/signup/", SignupView.as_view(), name="auth-signup"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("invites/", InviteCreateView.as_view(), name="invite-create"),
    path("invites/<str:token>/", InvitePreviewView.as_view(), name="invite-preview"),
    path("invites/<str:token>/accept/", InviteAcceptView.as_view(), name="invite-accept"),
]
```

- [ ] **Step 7: Generate and inspect migration**

Run:

```bash
cd backend && python manage.py makemigrations accounts
```

Expected: creates `backend/accounts/migrations/0002_invite.py` with an `Invite` model, indexes `invite_org_created_idx` and `invite_token_hash_idx`, and foreign keys to organization, team, created user, and accepted user.

- [ ] **Step 8: Verify invite tests pass**

Run:

```bash
cd backend && python -m pytest tests/test_invites_api.py -q
```

Expected: PASS.

- [ ] **Step 9: Run full backend tests**

Run:

```bash
cd backend && python -m pytest
```

Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add backend/accounts/models.py backend/accounts/invites.py backend/accounts/serializers.py backend/accounts/views.py backend/accounts/urls.py backend/accounts/migrations/0002_invite.py backend/tests/test_invites_api.py
git commit -m "feat: add copyable invite links"
```

---

### Task 4: Backend JWT Protection Regressions

**Files:**
- Create: `backend/tests/test_jwt_protected_endpoints.py`
- Modify: backend views only if tests expose a regression

**Assigned agent:** testing

- [ ] **Step 1: Write protected endpoint regression tests**

Create `backend/tests/test_jwt_protected_endpoints.py`:

```python
"""Regression tests for JWT-protected tenant endpoints."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from accounts.models import Membership, Organization
from library.models import Resource
from library.services import create_resource_with_version


def bearer(user: User) -> str:
    return f"Bearer {str(AccessToken.for_user(user))}"


@pytest.mark.django_db
def test_builder_endpoints_require_bearer_token():
    client = APIClient()

    assert client.get("/api/tenancy/context/").status_code == 401
    assert client.get("/api/library/resources/").status_code == 401
    assert client.get("/api/agents/").status_code == 401


@pytest.mark.django_db
def test_bearer_token_allows_visible_resource_list():
    user = User.objects.create_user(username="ada@example.com", email="ada@example.com")
    organization = Organization.objects.create(name="Visible Org", slug="visible")
    Membership.objects.create(user=user, organization=organization, role=Membership.Role.ADMIN)
    create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.SKILL,
        title="Visible Skill",
        description="Visible to Ada.",
        body="Visible instructions.",
        schema={},
    )
    client = APIClient()

    response = client.get("/api/library/resources/", HTTP_AUTHORIZATION=bearer(user))

    assert response.status_code == 200
    assert response.json()[0]["title"] == "Visible Skill"


@pytest.mark.django_db
def test_bearer_token_still_hides_cross_tenant_resource_detail():
    user = User.objects.create_user(username="ada@example.com", email="ada@example.com")
    other_user = User.objects.create_user(username="grace@example.com", email="grace@example.com")
    visible_org = Organization.objects.create(name="Visible Org", slug="visible")
    hidden_org = Organization.objects.create(name="Hidden Org", slug="hidden")
    Membership.objects.create(user=user, organization=visible_org, role=Membership.Role.ADMIN)
    Membership.objects.create(user=other_user, organization=hidden_org, role=Membership.Role.ADMIN)
    hidden_resource = create_resource_with_version(
        actor=other_user,
        organization=hidden_org,
        resource_type=Resource.ResourceType.SKILL,
        title="Hidden Skill",
        description="Hidden from Ada.",
        body="Hidden instructions.",
        schema={},
    )
    client = APIClient()

    response = client.get(
        f"/api/library/resources/{hidden_resource.id}/",
        HTTP_AUTHORIZATION=bearer(user),
    )

    assert response.status_code == 404
```

- [ ] **Step 2: Run the protection tests**

Run:

```bash
cd backend && python -m pytest tests/test_jwt_protected_endpoints.py -q
```

Expected: PASS after Tasks 1-3.

- [ ] **Step 3: Run backend tests**

Run:

```bash
cd backend && python -m pytest
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add backend/tests/test_jwt_protected_endpoints.py
git commit -m "test: cover jwt protected tenant endpoints"
```

---

### Task 5: Frontend Auth Token Client and Types

**Files:**
- Create: `frontend/src/lib/api/authToken.ts`
- Modify: `frontend/src/lib/api/types.ts`
- Modify: `frontend/src/lib/api/client.ts`
- Modify: `frontend/src/lib/api/client.test.ts`
- Modify: `frontend/src/lib/api/client.node.test.ts`

**Assigned agent:** coding

- [ ] **Step 1: Write failing API client tests**

Extend `frontend/src/lib/api/client.test.ts`:

```ts
import { clearAccessToken, setAccessToken } from "./authToken";
import { apiGet, apiPost, refreshAccessToken, toApiUrl } from "./client";

it("sends bearer tokens from memory", async () => {
  setAccessToken("access-token");
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
  vi.stubGlobal("fetch", fetchMock);

  await apiGet("agents");

  expect(fetchMock).toHaveBeenCalledWith("/api/agents/", {
    credentials: "include",
    headers: { Authorization: "Bearer access-token" }
  });
});

it("refreshes once after a 401 and retries the original request", async () => {
  clearAccessToken();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ detail: "expired" }) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ access: "new-token", user: { id: 1, email: "ada@example.com", name: "Ada", memberships: [] } }) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [{ id: "agent-1" }] });
  vi.stubGlobal("fetch", fetchMock);

  const result = await apiGet("agents");

  expect(result).toEqual([{ id: "agent-1" }]);
  expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/auth/refresh/", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  expect(fetchMock).toHaveBeenNthCalledWith(3, "/api/agents/", {
    credentials: "include",
    headers: { Authorization: "Bearer new-token" }
  });
});
```

Update the existing "emits canonical trailing-slash URLs when fetching" assertion to expect empty headers:

```ts
expect(fetchMock).toHaveBeenCalledWith("/api/agents/", {
  credentials: "include",
  headers: {}
});
```

Update `frontend/src/lib/api/client.node.test.ts` expected fetch options:

```ts
assert.deepEqual(fetchMock.mock.calls[0].arguments[1], { credentials: "include", headers: {} });
```

- [ ] **Step 2: Run failing frontend client tests**

Run:

```bash
cd frontend && npm test -- src/lib/api/client.test.ts
```

Expected: FAIL because `authToken` and refresh retry logic do not exist.

- [ ] **Step 3: Add in-memory token helper**

Create `frontend/src/lib/api/authToken.ts`:

```ts
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}
```

- [ ] **Step 4: Add auth and write types**

Append to `frontend/src/lib/api/types.ts`:

```ts
export interface AuthUser {
  id: number;
  email: string;
  name: string;
  memberships: Membership[];
}

export interface AuthResponse {
  access: string;
  user: AuthUser;
}

export interface SignupRequest {
  email: string;
  password: string;
  name?: string;
  organizationName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface InvitePreview {
  organization: Organization;
  team: Team | null;
  role: Membership["role"];
  expiresAt: string | null;
}

export interface InviteCreateRequest {
  organizationId: UUID;
  teamId?: UUID | null;
  role: Membership["role"];
  expiresAt?: string | null;
}

export interface InviteCreateResponse extends InvitePreview {
  id: UUID;
  token: string;
  url: string;
}

export interface InviteAcceptRequest {
  email?: string;
  password?: string;
  name?: string;
}

export interface ResourceCreateRequest {
  organization: UUID;
  team?: UUID | null;
  resource_type: ResourceType;
  title: string;
  description?: string;
  body?: string;
  schema?: Record<string, unknown>;
}

export interface ResourceVersionCreateRequest {
  body: string;
  schema: Record<string, unknown>;
  change_summary: string;
}

export interface AgentPinWrite {
  resourceVersionId: UUID;
  sortOrder?: number;
}

export interface AgentCreateRequest {
  organizationId: UUID;
  teamId?: UUID | null;
  name: string;
  role: string;
  instructions?: string;
  pins?: AgentPinWrite[];
  canvas?: AgentCanvas;
  compilationSettings?: Record<string, unknown>;
}

export type AgentPatchRequest = Partial<AgentCreateRequest>;
```

- [ ] **Step 5: Replace API client with auth-aware helpers**

Replace `frontend/src/lib/api/client.ts` with:

```ts
// Typed fetch helpers for the Forge API. Paths are normalized to Django's trailing-slash routes.

import { clearAccessToken, getAccessToken, setAccessToken } from "./authToken";
import type {
  Agent,
  AgentCreateRequest,
  AgentPatchRequest,
  ApplyUpgradesRequest,
  ApplyUpgradesResponse,
  AuthResponse,
  CompileResponse,
  InviteAcceptRequest,
  InviteCreateRequest,
  InviteCreateResponse,
  InvitePreview,
  LoginRequest,
  Resource,
  ResourceCreateRequest,
  ResourceVersion,
  ResourceVersionCreateRequest,
  SignupRequest,
  TenancyContext,
  UpgradeRow,
  UUID
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/$/, "");

export type ApiUrl = `${string}/api/${string}/`;

export function toApiUrl(path: string): ApiUrl {
  const canonicalPath = path.replace(/^\/+/, "").replace(/^api\/?/, "").replace(/\/+$/, "");
  const suffix = canonicalPath ? `${canonicalPath}/` : "";
  return `${API_BASE}/api/${suffix}` as ApiUrl;
}

async function parseJson<T>(response: Response, method: string, url: string): Promise<T> {
  if (!response.ok) {
    let detail = `${method} ${url} failed with ${response.status}`;
    try {
      const payload = await response.json();
      detail = typeof payload?.detail === "string" ? payload.detail : JSON.stringify(payload);
    } catch {
      detail = `${method} ${url} failed with ${response.status}`;
    }
    throw new Error(detail);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

function authHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const token = getAccessToken();
  return token ? { ...extraHeaders, Authorization: `Bearer ${token}` } : extraHeaders;
}

export async function refreshAccessToken(): Promise<AuthResponse> {
  const url = toApiUrl("auth/refresh");
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  const payload = await parseJson<AuthResponse>(response, "POST", url);
  setAccessToken(payload.access);
  return payload;
}

async function request<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown, retry = true): Promise<T> {
  const url = toApiUrl(path);
  const response = await fetch(url, {
    method: method === "GET" ? undefined : method,
    credentials: "include",
    headers: method === "GET" ? authHeaders() : authHeaders({ "Content-Type": "application/json" }),
    body: method === "GET" ? undefined : JSON.stringify(body ?? {})
  });

  if (response.status === 401 && retry) {
    try {
      await refreshAccessToken();
      return request<T>(method, path, body, false);
    } catch {
      clearAccessToken();
    }
  }

  return parseJson<T>(response, method, url);
}

export async function apiGet<T>(path: string): Promise<T> {
  return request<T>("GET", path);
}

export async function apiPost<T>(path: string, body: unknown = {}): Promise<T> {
  return request<T>("POST", path, body);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return request<T>("PATCH", path, body);
}

export async function signup(requestBody: SignupRequest): Promise<AuthResponse> {
  const payload = await apiPost<AuthResponse>("auth/signup", requestBody);
  setAccessToken(payload.access);
  return payload;
}

export async function login(requestBody: LoginRequest): Promise<AuthResponse> {
  const payload = await apiPost<AuthResponse>("auth/login", requestBody);
  setAccessToken(payload.access);
  return payload;
}

export async function logout(): Promise<void> {
  await apiPost<void>("auth/logout", {});
  clearAccessToken();
}

export async function fetchMe(): Promise<AuthResponse["user"]> {
  const payload = await apiGet<{ user: AuthResponse["user"] }>("auth/me");
  return payload.user;
}

export async function fetchInvite(token: string): Promise<InvitePreview> {
  return apiGet<InvitePreview>(`invites/${token}`);
}

export async function createInvite(requestBody: InviteCreateRequest): Promise<InviteCreateResponse> {
  return apiPost<InviteCreateResponse>("invites", requestBody);
}

export async function acceptInvite(token: string, requestBody: InviteAcceptRequest): Promise<AuthResponse> {
  const payload = await apiPost<AuthResponse>(`invites/${token}/accept`, requestBody);
  setAccessToken(payload.access);
  return payload;
}

export async function fetchTenancyContext(): Promise<TenancyContext> {
  return apiGet<TenancyContext>("tenancy/context");
}

export async function fetchResources(): Promise<Resource[]> {
  return apiGet<Resource[]>("library/resources");
}

export async function createResource(requestBody: ResourceCreateRequest): Promise<Resource> {
  return apiPost<Resource>("library/resources", requestBody);
}

export async function createResourceVersion(resourceId: UUID, requestBody: ResourceVersionCreateRequest): Promise<ResourceVersion> {
  return apiPost<ResourceVersion>(`library/resources/${resourceId}/versions`, requestBody);
}

export async function fetchAgents(): Promise<Agent[]> {
  return apiGet<Agent[]>("agents");
}

export async function createAgent(requestBody: AgentCreateRequest): Promise<Agent> {
  return apiPost<Agent>("agents", requestBody);
}

export async function patchAgent(agentId: UUID, requestBody: AgentPatchRequest): Promise<Agent> {
  return apiPatch<Agent>(`agents/${agentId}`, requestBody);
}

export async function compileAgent(agentId: UUID): Promise<CompileResponse> {
  return apiPost<CompileResponse>(`agents/${agentId}/compile`, {});
}

export async function fetchAgentUpgrades(agentId: UUID): Promise<UpgradeRow[]> {
  return apiGet<UpgradeRow[]>(`agents/${agentId}/upgrades`);
}

export async function applyAgentUpgrades(agentId: UUID, requestBody: ApplyUpgradesRequest): Promise<ApplyUpgradesResponse> {
  return apiPost<ApplyUpgradesResponse>(`agents/${agentId}/upgrades/apply`, requestBody);
}
```

- [ ] **Step 6: Verify frontend client tests pass**

Run:

```bash
cd frontend && npm test -- src/lib/api/client.test.ts
```

Expected: PASS.

Run the dependency-free node test:

```bash
cd frontend && node --test --import tsx src/lib/api/client.node.test.ts
```

If `tsx` is not installed, keep `client.node.test.ts` aligned with the implementation and rely on `npm test`; do not add a new runtime dependency just for this historical smoke test.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/lib/api/authToken.ts frontend/src/lib/api/types.ts frontend/src/lib/api/client.ts frontend/src/lib/api/client.test.ts frontend/src/lib/api/client.node.test.ts
git commit -m "feat: add auth-aware frontend api client"
```

---

### Task 6: Frontend Auth State, Bootstrap, and Builder Guard

**Files:**
- Create: `frontend/src/store/authSlice.ts`
- Modify: `frontend/src/store/store.ts`
- Create: `frontend/src/components/auth/AuthBootstrap.tsx`
- Create: `frontend/src/components/auth/RequireAuth.tsx`
- Modify: `frontend/src/app/providers.tsx`
- Modify: `frontend/src/app/builder/page.tsx`
- Create: `frontend/src/store/authSlice.test.ts`

**Assigned agent:** coding

- [ ] **Step 1: Write failing auth slice tests**

Create `frontend/src/store/authSlice.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import authReducer, { loginUser, logoutUser, restoreAuth } from "./authSlice";
import type { AuthState } from "./authSlice";

const user = {
  id: 1,
  email: "ada@example.com",
  name: "Ada",
  memberships: [
    {
      id: "membership-1",
      organization: { id: "org-1", name: "Acme", slug: "acme" },
      team: null,
      role: "owner" as const
    }
  ]
};

describe("auth reducer", () => {
  it("stores restored auth user", () => {
    const state = authReducer(undefined, restoreAuth.fulfilled({ access: "token", user }, "", undefined));

    expect(state.status).toBe("authenticated");
    expect(state.user).toEqual(user);
    expect(state.error).toBeNull();
  });

  it("clears user on logout", () => {
    const initialState: AuthState = { user, status: "authenticated", error: null };

    const state = authReducer(initialState, logoutUser.fulfilled(undefined, "", undefined));

    expect(state.user).toBeNull();
    expect(state.status).toBe("anonymous");
  });

  it("records login errors", () => {
    const state = authReducer(
      undefined,
      loginUser.rejected(new Error("Invalid email or password."), "", { email: "ada@example.com", password: "bad" })
    );

    expect(state.status).toBe("anonymous");
    expect(state.error).toBe("Invalid email or password.");
  });
});
```

- [ ] **Step 2: Run failing auth slice tests**

Run:

```bash
cd frontend && npm test -- src/store/authSlice.test.ts
```

Expected: FAIL because `authSlice.ts` does not exist.

- [ ] **Step 3: Add auth slice**

Create `frontend/src/store/authSlice.ts`:

```ts
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { acceptInvite, fetchMe, login, logout, refreshAccessToken, signup } from "@/lib/api/client";
import type { AuthUser, InviteAcceptRequest, LoginRequest, SignupRequest } from "@/lib/api/types";

export interface AuthState {
  user: AuthUser | null;
  status: "bootstrapping" | "anonymous" | "authenticated" | "loading";
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  status: "bootstrapping",
  error: null
};

export const restoreAuth = createAsyncThunk("auth/restore", async () => {
  const restored = await refreshAccessToken();
  return restored;
});

export const loadCurrentUser = createAsyncThunk("auth/me", async () => {
  return fetchMe();
});

export const signupUser = createAsyncThunk("auth/signup", async (request: SignupRequest) => {
  return signup(request);
});

export const loginUser = createAsyncThunk("auth/login", async (request: LoginRequest) => {
  return login(request);
});

export const logoutUser = createAsyncThunk("auth/logout", async () => {
  await logout();
});

export const acceptInviteUser = createAsyncThunk(
  "auth/acceptInvite",
  async ({ token, request }: { token: string; request: InviteAcceptRequest }) => {
    return acceptInvite(token, request);
  }
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(restoreAuth.pending, (state) => {
        state.status = "bootstrapping";
        state.error = null;
      })
      .addCase(restoreAuth.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.status = "authenticated";
        state.error = null;
      })
      .addCase(restoreAuth.rejected, (state) => {
        state.user = null;
        state.status = "anonymous";
        state.error = null;
      })
      .addCase(loadCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = "authenticated";
        state.error = null;
      })
      .addCase(signupUser.pending, markLoading)
      .addCase(loginUser.pending, markLoading)
      .addCase(acceptInviteUser.pending, markLoading)
      .addCase(signupUser.fulfilled, markAuthenticated)
      .addCase(loginUser.fulfilled, markAuthenticated)
      .addCase(acceptInviteUser.fulfilled, markAuthenticated)
      .addCase(signupUser.rejected, markAnonymousError)
      .addCase(loginUser.rejected, markAnonymousError)
      .addCase(acceptInviteUser.rejected, markAnonymousError)
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.status = "anonymous";
        state.error = null;
      });
  }
});

function markLoading(state: AuthState) {
  state.status = "loading";
  state.error = null;
}

function markAuthenticated(state: AuthState, action: { payload: { user: AuthUser } }) {
  state.user = action.payload.user;
  state.status = "authenticated";
  state.error = null;
}

function markAnonymousError(state: AuthState, action: { error: { message?: string } }) {
  state.user = null;
  state.status = "anonymous";
  state.error = action.error.message ?? "Authentication failed.";
}

export default authSlice.reducer;
```

- [ ] **Step 4: Register auth reducer**

Modify `frontend/src/store/store.ts`:

```ts
import authReducer from "@/store/authSlice";
import builderReducer from "@/store/builderSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    builder: builderReducer
  }
});
```

- [ ] **Step 5: Add auth bootstrap and guard components**

Create `frontend/src/components/auth/AuthBootstrap.tsx`:

```tsx
"use client";

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { restoreAuth } from "@/store/authSlice";
import type { AppDispatch, RootState } from "@/store/store";

export default function AuthBootstrap({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);

  useEffect(() => {
    if (status === "bootstrapping") {
      void dispatch(restoreAuth());
    }
  }, [dispatch, status]);

  return children;
}
```

Create `frontend/src/components/auth/RequireAuth.tsx`:

```tsx
"use client";

import { Box, Button, CircularProgress, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store/store";

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const status = useSelector((state: RootState) => state.auth.status);

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router, status]);

  if (status === "bootstrapping" || status === "loading") {
    return (
      <Box sx={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
        <CircularProgress aria-label="Checking authentication" />
      </Box>
    );
  }

  if (status === "anonymous") {
    return (
      <Box sx={{ display: "grid", minHeight: "100vh", placeItems: "center", p: 3 }}>
        <Stack spacing={2} sx={{ maxWidth: 360, textAlign: "center" }}>
          <Typography component="h1" variant="h1">
            Sign in required
          </Typography>
          <Typography color="text.secondary" variant="body2">
            You need to sign in before opening the Forge builder.
          </Typography>
          <Button component={Link} href="/login" variant="contained">
            Sign in
          </Button>
        </Stack>
      </Box>
    );
  }

  return children;
}
```

- [ ] **Step 6: Wire bootstrap and builder guard**

Modify `frontend/src/app/providers.tsx`:

```tsx
import AuthBootstrap from "@/components/auth/AuthBootstrap";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AuthBootstrap>{children}</AuthBootstrap>
      </ThemeProvider>
    </Provider>
  );
}
```

Modify `frontend/src/app/builder/page.tsx`:

```tsx
import RequireAuth from "@/components/auth/RequireAuth";
import ForgeShell from "@/components/layout/ForgeShell";

export default function BuilderPage() {
  return (
    <RequireAuth>
      <ForgeShell />
    </RequireAuth>
  );
}
```

- [ ] **Step 7: Verify auth state tests pass**

Run:

```bash
cd frontend && npm test -- src/store/authSlice.test.ts
```

Expected: PASS.

- [ ] **Step 8: Build frontend**

Run:

```bash
cd frontend && npm run build
```

Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/store/authSlice.ts frontend/src/store/store.ts frontend/src/components/auth/AuthBootstrap.tsx frontend/src/components/auth/RequireAuth.tsx frontend/src/app/providers.tsx frontend/src/app/builder/page.tsx frontend/src/store/authSlice.test.ts
git commit -m "feat: add frontend auth state and builder guard"
```

---

### Task 7: Login, Signup, Invite, and Guide Routes

**Files:**
- Create: `frontend/src/app/login/page.tsx`
- Create: `frontend/src/app/signup/page.tsx`
- Create: `frontend/src/app/invite/[token]/page.tsx`
- Create: `frontend/src/app/guide/page.tsx`
- Modify: `frontend/src/components/layout/ForgeShell.tsx`
- Modify: `frontend/src/app/page.tsx`

**Assigned agent:** coding

- [ ] **Step 1: Add login page**

Create `frontend/src/app/login/page.tsx`:

```tsx
"use client";

import { Alert, Box, Button, Link as MuiLink, Stack, TextField, Typography } from "@mui/material";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loginUser } from "@/store/authSlice";
import type { AppDispatch, RootState } from "@/store/store";

export default function LoginPage() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { error, status } = useSelector((state: RootState) => state.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const next = searchParams.get("next") ?? "/builder";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(next);
    }
  }, [next, router, status]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void dispatch(loginUser({ email, password }));
  }

  return (
    <Box component="main" sx={{ display: "grid", minHeight: "100vh", placeItems: "center", p: 3 }}>
      <Box component="form" onSubmit={submit} sx={{ maxWidth: 420, width: "100%" }}>
        <Stack spacing={2}>
          <Typography component="h1" variant="h1">
            Sign in to Forge
          </Typography>
          <TextField autoComplete="email" label="Email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
          <TextField autoComplete="current-password" label="Password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Button disabled={status === "loading"} type="submit" variant="contained">
            Sign in
          </Button>
          <Typography color="text.secondary" variant="body2">
            New to Forge?{" "}
            <MuiLink component={Link} href="/signup">
              Create an organization
            </MuiLink>
          </Typography>
          <MuiLink component={Link} href="/guide">
            Read the guide
          </MuiLink>
        </Stack>
      </Box>
    </Box>
  );
}
```

- [ ] **Step 2: Add signup page**

Create `frontend/src/app/signup/page.tsx`:

```tsx
"use client";

import { Alert, Box, Button, Link as MuiLink, Stack, TextField, Typography } from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { signupUser } from "@/store/authSlice";
import type { AppDispatch, RootState } from "@/store/store";

export default function SignupPage() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { error, status } = useSelector((state: RootState) => state.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/builder");
    }
  }, [router, status]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void dispatch(signupUser({ email, password, name, organizationName }));
  }

  return (
    <Box component="main" sx={{ display: "grid", minHeight: "100vh", placeItems: "center", p: 3 }}>
      <Box component="form" onSubmit={submit} sx={{ maxWidth: 460, width: "100%" }}>
        <Stack spacing={2}>
          <Typography component="h1" variant="h1">
            Create your Forge organization
          </Typography>
          <TextField label="Name" onChange={(event) => setName(event.target.value)} value={name} />
          <TextField autoComplete="email" label="Email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
          <TextField autoComplete="new-password" label="Password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
          <TextField label="Organization name" onChange={(event) => setOrganizationName(event.target.value)} required value={organizationName} />
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Button disabled={status === "loading"} type="submit" variant="contained">
            Create organization
          </Button>
          <Typography color="text.secondary" variant="body2">
            Already have an account?{" "}
            <MuiLink component={Link} href="/login">
              Sign in
            </MuiLink>
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}
```

- [ ] **Step 3: Add invite acceptance page**

Create `frontend/src/app/invite/[token]/page.tsx`:

```tsx
"use client";

import { Alert, Box, Button, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import { useParams, useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchInvite } from "@/lib/api/client";
import type { InvitePreview } from "@/lib/api/types";
import { acceptInviteUser } from "@/store/authSlice";
import type { AppDispatch, RootState } from "@/store/store";

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const auth = useSelector((state: RootState) => state.auth);
  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    fetchInvite(token).then(setInvite).catch((error) => setLoadError(error instanceof Error ? error.message : "Invite could not be loaded."));
  }, [token]);

  useEffect(() => {
    if (auth.status === "authenticated" && invite) {
      router.replace("/builder");
    }
  }, [auth.status, invite, router]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = auth.user ? {} : { email, password, name };
    void dispatch(acceptInviteUser({ token, request }));
  }

  if (loadError) {
    return <InviteFrame><Alert severity="error">{loadError}</Alert></InviteFrame>;
  }

  if (!invite) {
    return <InviteFrame><CircularProgress aria-label="Loading invite" /></InviteFrame>;
  }

  return (
    <InviteFrame>
      <Box component="form" onSubmit={submit} sx={{ maxWidth: 460, width: "100%" }}>
        <Stack spacing={2}>
          <Typography component="h1" variant="h1">
            Join {invite.organization.name}
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Role: {invite.role}
            {invite.team ? ` · Team: ${invite.team.name}` : ""}
          </Typography>
          {auth.user ? null : (
            <>
              <TextField label="Name" onChange={(event) => setName(event.target.value)} value={name} />
              <TextField autoComplete="email" label="Email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
              <TextField autoComplete="new-password" label="Password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
            </>
          )}
          {auth.error ? <Alert severity="error">{auth.error}</Alert> : null}
          <Button disabled={auth.status === "loading"} type="submit" variant="contained">
            Accept invite
          </Button>
        </Stack>
      </Box>
    </InviteFrame>
  );
}

function InviteFrame({ children }: { children: React.ReactNode }) {
  return (
    <Box component="main" sx={{ display: "grid", minHeight: "100vh", placeItems: "center", p: 3 }}>
      {children}
    </Box>
  );
}
```

- [ ] **Step 4: Add static guide page**

Create `frontend/src/app/guide/page.tsx`:

```tsx
import { Box, Button, Stack, Typography } from "@mui/material";
import Link from "next/link";

const sections = [
  {
    title: "What Forge Builds",
    body: "Forge is a builder for reusable agent definitions. It stores resources and manifests, then compiles a portable system prompt for another runtime to execute."
  },
  {
    title: "Resources and Versions",
    body: "Skills, rulesets, and tools are versioned resources. Editing content creates a new immutable version so existing agents keep using the exact version they pinned."
  },
  {
    title: "Agents and Pins",
    body: "An agent combines role text, instructions, compilation settings, canvas layout, and exact resource-version pins. Pinning an exact version keeps compiled prompts reproducible."
  },
  {
    title: "Compiling and Upgrades",
    body: "Compile preview resolves the pinned versions and shows the generated prompt. Assisted upgrades compare pinned versions to newer versions and apply only the upgrades you select."
  },
  {
    title: "AI Authoring",
    body: "AI authoring can generate draft agents or expand a resource into a new version. Review generated content before saving it into your library or manifest."
  }
];

export default function GuidePage() {
  return (
    <Box component="main" sx={{ bgcolor: "background.default", minHeight: "100vh", px: 3, py: 5 }}>
      <Stack spacing={3} sx={{ maxWidth: 860, mx: "auto" }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
          <Box sx={{ flex: 1 }}>
            <Typography component="h1" variant="h1">
              How to use Forge
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }} variant="body1">
              Compose versioned building blocks into agent manifests and compile portable prompts.
            </Typography>
          </Box>
          <Button component={Link} href="/builder" variant="contained">
            Back to builder
          </Button>
        </Stack>
        {sections.map((section) => (
          <Box key={section.title} component="section" sx={{ bgcolor: "background.paper", border: "1px solid #dbe3ef", borderRadius: 1, p: 2 }}>
            <Typography component="h2" variant="h2">
              {section.title}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
              {section.body}
            </Typography>
          </Box>
        ))}
        <Box component="section" sx={{ bgcolor: "background.paper", border: "1px solid #dbe3ef", borderRadius: 1, p: 2 }}>
          <Typography component="h2" variant="h2">
            Current Limits
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
            Forge compiles prompts but does not execute generated agents or tool schemas. Runtime execution and per-organization LLM credential management are outside this version.
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}
```

- [ ] **Step 5: Add guide and logout links to shell**

In `frontend/src/components/layout/ForgeShell.tsx`, add imports:

```tsx
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import LogoutIcon from "@mui/icons-material/Logout";
import { Button, IconButton, Tooltip } from "@mui/material";
import Link from "next/link";
import { logoutUser } from "@/store/authSlice";
```

In the header right `Stack`, add these controls before the count chips:

```tsx
<Tooltip title="Guide">
  <IconButton aria-label="Open guide" component={Link} href="/guide" size="small">
    <HelpOutlineIcon fontSize="small" />
  </IconButton>
</Tooltip>
<Button
  onClick={() => void dispatch(logoutUser())}
  size="small"
  startIcon={<LogoutIcon />}
  variant="outlined"
>
  Sign out
</Button>
```

- [ ] **Step 6: Keep root redirect unchanged**

Verify `frontend/src/app/page.tsx` still redirects to `/builder`:

```tsx
import { redirect } from "next/navigation";

export default function HomePage() {
  redirect("/builder");
}
```

- [ ] **Step 7: Build frontend**

Run:

```bash
cd frontend && npm run build
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/app/login/page.tsx frontend/src/app/signup/page.tsx frontend/src/app/invite/[token]/page.tsx frontend/src/app/guide/page.tsx frontend/src/components/layout/ForgeShell.tsx frontend/src/app/page.tsx
git commit -m "feat: add auth onboarding pages and guide"
```

---

### Task 8: Builder Write API Thunks

**Files:**
- Modify: `frontend/src/store/builderSlice.ts`
- Modify: `frontend/src/store/builderSlice.test.ts`

**Assigned agent:** coding

- [ ] **Step 1: Write failing builder thunk tests**

Extend `frontend/src/store/builderSlice.test.ts` with reducer coverage for successful create and compile actions:

```ts
import { createAgentThunk, createResourceThunk, compileAgentThunk, updateAgentThunk } from "./builderSlice";

it("stores a newly created resource", () => {
  const state = builderReducer(undefined, createResourceThunk.fulfilled(resource, "", {
    organization: "org-1",
    resource_type: "skill",
    title: "Test Authoring",
    description: "Writes tests.",
    body: "Write tests.",
    schema: {}
  }));

  expect(state.resources).toEqual([resource]);
});

it("stores a newly created agent and selects it", () => {
  const state = builderReducer(undefined, createAgentThunk.fulfilled(agent, "", {
    organizationId: "org-1",
    name: "Software Development Agent",
    role: "Build tested software."
  }));

  expect(state.agents).toEqual([agent]);
  expect(state.selectedAgentId).toBe("agent-1");
});

it("replaces an updated agent in place", () => {
  const loaded = builderReducer(
    undefined,
    loadBuilderData.fulfilled({ resources: [resource], agents: [agent], organizationId: "org-1" }, "", undefined)
  );
  const updated = { ...agent, name: "Updated Agent" };

  const state = builderReducer(loaded, updateAgentThunk.fulfilled(updated, "", {
    agentId: "agent-1",
    patch: { name: "Updated Agent" }
  }));

  expect(state.agents[0].name).toBe("Updated Agent");
});

it("stores compile preview", () => {
  const state = builderReducer(undefined, compileAgentThunk.fulfilled({
    agentId: "agent-1",
    compiledPrompt: "# Agent",
    sourceVersionIds: ["version-1"],
    compiledAt: "2026-05-30T00:00:00Z"
  }, "", "agent-1"));

  expect(state.compilePreview?.compiledPrompt).toBe("# Agent");
});
```

- [ ] **Step 2: Run failing builder tests**

Run:

```bash
cd frontend && npm test -- src/store/builderSlice.test.ts
```

Expected: FAIL because the new thunks and `compilePreview` state do not exist.

- [ ] **Step 3: Add builder write state and thunks**

In `frontend/src/store/builderSlice.ts`, expand imports:

```ts
import {
  applyAgentUpgrades,
  compileAgent,
  createAgent,
  createResource,
  createResourceVersion,
  fetchAgentUpgrades,
  fetchAgents,
  fetchResources,
  fetchTenancyContext,
  patchAgent
} from "@/lib/api/client";
import type {
  Agent,
  AgentCreateRequest,
  AgentPatchRequest,
  ApplyUpgradesRequest,
  CompileResponse,
  Resource,
  ResourceCreateRequest,
  ResourceVersionCreateRequest,
  UpgradeRow,
  UUID
} from "@/lib/api/types";
```

Expand `BuilderState`:

```ts
  compilePreview: CompileResponse | null;
  writeStatus: "idle" | "saving" | "failed";
  writeError: string | null;
```

Add initial values:

```ts
  compilePreview: null,
  writeStatus: "idle",
  writeError: null
```

Add thunks above `createSlice`:

```ts
export const createResourceThunk = createAsyncThunk("builder/createResource", async (request: ResourceCreateRequest) => {
  return createResource(request);
});

export const createResourceVersionThunk = createAsyncThunk(
  "builder/createResourceVersion",
  async ({ resourceId, request }: { resourceId: UUID; request: ResourceVersionCreateRequest }) => {
    await createResourceVersion(resourceId, request);
    return fetchResources();
  }
);

export const createAgentThunk = createAsyncThunk("builder/createAgent", async (request: AgentCreateRequest) => {
  return createAgent(request);
});

export const updateAgentThunk = createAsyncThunk(
  "builder/updateAgent",
  async ({ agentId, patch }: { agentId: UUID; patch: AgentPatchRequest }) => {
    return patchAgent(agentId, patch);
  }
);

export const compileAgentThunk = createAsyncThunk("builder/compileAgent", async (agentId: UUID) => {
  return compileAgent(agentId);
});

export const fetchUpgradesThunk = createAsyncThunk("builder/fetchUpgrades", async (agentId: UUID) => {
  return fetchAgentUpgrades(agentId);
});

export const applyUpgradesThunk = createAsyncThunk(
  "builder/applyUpgrades",
  async ({ agentId, request }: { agentId: UUID; request: ApplyUpgradesRequest }) => {
    await applyAgentUpgrades(agentId, request);
    const [agents, upgrades] = await Promise.all([fetchAgents(), fetchAgentUpgrades(agentId)]);
    return { agents, upgrades };
  }
);
```

Add extra reducer helpers inside `extraReducers`:

```ts
      .addCase(createResourceThunk.fulfilled, (state, action) => {
        state.writeStatus = "idle";
        state.resources.unshift(action.payload);
      })
      .addCase(createResourceVersionThunk.fulfilled, (state, action) => {
        state.writeStatus = "idle";
        state.resources = action.payload;
      })
      .addCase(createAgentThunk.fulfilled, (state, action) => {
        state.writeStatus = "idle";
        state.agents.unshift(action.payload);
        state.selectedAgentId = action.payload.id;
      })
      .addCase(updateAgentThunk.fulfilled, (state, action) => {
        state.writeStatus = "idle";
        state.agents = state.agents.map((agent) => agent.id === action.payload.id ? action.payload : agent);
      })
      .addCase(compileAgentThunk.fulfilled, (state, action) => {
        state.writeStatus = "idle";
        state.compilePreview = action.payload;
      })
      .addCase(fetchUpgradesThunk.fulfilled, (state, action) => {
        state.upgrades = action.payload;
      })
      .addCase(applyUpgradesThunk.fulfilled, (state, action) => {
        state.writeStatus = "idle";
        state.agents = action.payload.agents;
        state.upgrades = action.payload.upgrades;
      })
      .addMatcher(
        (action) => action.type.startsWith("builder/") && action.type.endsWith("/pending") && action.type !== loadBuilderData.pending.type,
        (state) => {
          state.writeStatus = "saving";
          state.writeError = null;
        }
      )
      .addMatcher(
        (action) => action.type.startsWith("builder/") && action.type.endsWith("/rejected"),
        (state, action) => {
          state.writeStatus = "failed";
          state.writeError = action.error.message ?? "Builder write failed.";
        }
      );
```

- [ ] **Step 4: Update tests for expanded state**

Any manually constructed `BuilderState` in tests must include:

```ts
compilePreview: null,
writeStatus: "idle",
writeError: null
```

- [ ] **Step 5: Verify builder tests pass**

Run:

```bash
cd frontend && npm test -- src/store/builderSlice.test.ts src/store/builderSlice.tenancy.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/store/builderSlice.ts frontend/src/store/builderSlice.test.ts
git commit -m "feat: add builder write thunks"
```

---

### Task 9: Resource and Agent Creation UI

**Files:**
- Create: `frontend/src/components/library/ResourceDialog.tsx`
- Create: `frontend/src/components/editor/NewAgentDialog.tsx`
- Modify: `frontend/src/components/library/ResourceLibrary.tsx`
- Modify: `frontend/src/components/layout/ForgeShell.tsx`

**Assigned agent:** ui_ux

- [ ] **Step 1: Add new resource dialog**

Create `frontend/src/components/library/ResourceDialog.tsx`:

```tsx
"use client";

import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from "@mui/material";
import { type FormEvent, useState } from "react";
import type { ResourceCreateRequest, ResourceType, UUID } from "@/lib/api/types";

const resourceTypes: ResourceType[] = ["skill", "ruleset", "tool"];

export default function ResourceDialog({
  onClose,
  onCreate,
  open,
  organizationId
}: {
  onClose: () => void;
  onCreate: (request: ResourceCreateRequest) => void;
  open: boolean;
  organizationId: UUID | null;
}) {
  const [resourceType, setResourceType] = useState<ResourceType>("skill");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState("");
  const [schemaText, setSchemaText] = useState("{}");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId) {
      setError("Select an organization before creating a resource.");
      return;
    }
    let schema: Record<string, unknown>;
    try {
      schema = JSON.parse(schemaText) as Record<string, unknown>;
    } catch {
      setError("Schema must be valid JSON.");
      return;
    }
    onCreate({
      organization: organizationId,
      resource_type: resourceType,
      title: title.trim(),
      description: description.trim(),
      body,
      schema
    });
    setTitle("");
    setDescription("");
    setBody("");
    setSchemaText("{}");
    setError(null);
  }

  return (
    <Dialog fullWidth maxWidth="sm" onClose={onClose} open={open}>
      <DialogTitle>New resource</DialogTitle>
      <DialogContent>
        <Stack component="form" id="new-resource-form" onSubmit={submit} spacing={2} sx={{ pt: 1 }}>
          <TextField label="Type" onChange={(event) => setResourceType(event.target.value as ResourceType)} select value={resourceType}>
            {resourceTypes.map((type) => (
              <MenuItem key={type} value={type}>{type}</MenuItem>
            ))}
          </TextField>
          <TextField label="Title" onChange={(event) => setTitle(event.target.value)} required value={title} />
          <TextField label="Description" onChange={(event) => setDescription(event.target.value)} value={description} />
          <TextField label="Body" minRows={5} multiline onChange={(event) => setBody(event.target.value)} value={body} />
          <TextField label="Schema JSON" minRows={4} multiline onChange={(event) => setSchemaText(event.target.value)} value={schemaText} />
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button form="new-resource-form" type="submit" variant="contained">Create</Button>
      </DialogActions>
    </Dialog>
  );
}
```

- [ ] **Step 2: Add new agent dialog**

Create `frontend/src/components/editor/NewAgentDialog.tsx`:

```tsx
"use client";

import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import { type FormEvent, useState } from "react";
import type { AgentCreateRequest, UUID } from "@/lib/api/types";

export default function NewAgentDialog({
  onClose,
  onCreate,
  open,
  organizationId
}: {
  onClose: () => void;
  onCreate: (request: AgentCreateRequest) => void;
  open: boolean;
  organizationId: UUID | null;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId) {
      setError("Select an organization before creating an agent.");
      return;
    }
    onCreate({
      organizationId,
      name: name.trim(),
      role: role.trim(),
      instructions: instructions.trim(),
      pins: [],
      canvas: { nodes: [], edges: [] },
      compilationSettings: { includeToolSchemas: true }
    });
    setName("");
    setRole("");
    setInstructions("");
    setError(null);
  }

  return (
    <Dialog fullWidth maxWidth="sm" onClose={onClose} open={open}>
      <DialogTitle>New agent</DialogTitle>
      <DialogContent>
        <Stack component="form" id="new-agent-form" onSubmit={submit} spacing={2} sx={{ pt: 1 }}>
          <TextField label="Agent name" onChange={(event) => setName(event.target.value)} required value={name} />
          <TextField label="Role" minRows={4} multiline onChange={(event) => setRole(event.target.value)} required value={role} />
          <TextField label="Instructions" minRows={5} multiline onChange={(event) => setInstructions(event.target.value)} value={instructions} />
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button form="new-agent-form" type="submit" variant="contained">Create</Button>
      </DialogActions>
    </Dialog>
  );
}
```

- [ ] **Step 3: Add resource creation button**

Modify `ResourceLibrary` props:

```tsx
export default function ResourceLibrary({
  onCreateResource,
  organizationId,
  resources
}: {
  onCreateResource: (request: ResourceCreateRequest) => void;
  organizationId: UUID | null;
  resources: Resource[];
}) {
```

Add imports:

```tsx
import AddIcon from "@mui/icons-material/Add";
import { IconButton, Tooltip } from "@mui/material";
import ResourceDialog from "@/components/library/ResourceDialog";
import type { Resource, ResourceCreateRequest, ResourceType, UUID } from "@/lib/api/types";
```

Add state:

```tsx
const [createOpen, setCreateOpen] = useState(false);
```

Add the icon button in the library header:

```tsx
<Tooltip title="New resource">
  <IconButton aria-label="New resource" onClick={() => setCreateOpen(true)} size="small">
    <AddIcon fontSize="small" />
  </IconButton>
</Tooltip>
```

Render the dialog near the end of the component:

```tsx
<ResourceDialog
  onClose={() => setCreateOpen(false)}
  onCreate={(request) => {
    onCreateResource(request);
    setCreateOpen(false);
  }}
  open={createOpen}
  organizationId={organizationId}
/>
```

- [ ] **Step 4: Wire shell create actions**

In `ForgeShell`, import:

```tsx
import AddIcon from "@mui/icons-material/Add";
import NewAgentDialog from "@/components/editor/NewAgentDialog";
import { createAgentThunk, createResourceThunk } from "@/store/builderSlice";
```

Add component state:

```tsx
const [newAgentOpen, setNewAgentOpen] = useState(false);
```

Add a header action:

```tsx
<Button onClick={() => setNewAgentOpen(true)} size="small" startIcon={<AddIcon />} variant="contained">
  New agent
</Button>
```

Update `ResourceLibrary` usage:

```tsx
<ResourceLibrary
  onCreateResource={(request) => void dispatch(createResourceThunk(request))}
  organizationId={organizationId}
  resources={resources}
/>
```

Render the agent dialog inside the shell:

```tsx
<NewAgentDialog
  onClose={() => setNewAgentOpen(false)}
  onCreate={(request) => {
    void dispatch(createAgentThunk(request));
    setNewAgentOpen(false);
  }}
  open={newAgentOpen}
  organizationId={organizationId}
/>
```

- [ ] **Step 5: Build frontend**

Run:

```bash
cd frontend && npm run build
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/library/ResourceDialog.tsx frontend/src/components/editor/NewAgentDialog.tsx frontend/src/components/library/ResourceLibrary.tsx frontend/src/components/layout/ForgeShell.tsx
git commit -m "feat: add builder create dialogs"
```

---

### Task 10: Editable Agent Manifest, Resource Versions, and Pins

**Files:**
- Modify: `frontend/src/components/library/ResourceLibrary.tsx`
- Modify: `frontend/src/components/editor/SidePanelEditor.tsx`
- Modify: `frontend/src/components/layout/ForgeShell.tsx`

**Assigned agent:** coding

- [ ] **Step 1: Add pin callback to resource library**

Extend `ResourceLibrary` props:

```tsx
onPinResource: (resource: Resource) => void;
selectedAgentId: UUID | null;
```

Add import:

```tsx
import PushPinIcon from "@mui/icons-material/PushPin";
```

Add the pin button in each resource item stack:

```tsx
<Tooltip title={selectedAgentId ? "Pin latest version" : "Select an agent first"}>
  <span>
    <IconButton
      aria-label={`Pin ${resource.title}`}
      disabled={!selectedAgentId || !resource.latest_version}
      onClick={(event) => {
        event.stopPropagation();
        onPinResource(resource);
      }}
      size="small"
    >
      <PushPinIcon fontSize="small" />
    </IconButton>
  </span>
</Tooltip>
```

- [ ] **Step 2: Make side panel editable**

Replace `SidePanelEditor` props:

```tsx
interface SidePanelEditorProps {
  agent: Agent | null;
  onCreateResourceVersion: (resourceId: UUID, request: ResourceVersionCreateRequest) => void;
  onRemovePin: (pinId: UUID) => void;
  onReorderPin: (pinId: UUID, direction: "up" | "down") => void;
  onSaveAgent: (patch: AgentPatchRequest) => void;
  resources: Resource[];
  selectedNodeId: string | null;
  writeError: string | null;
}
```

Add local state synced from the selected agent:

```tsx
const [name, setName] = useState(agent?.name ?? "");
const [role, setRole] = useState(agent?.role ?? "");
const [instructions, setInstructions] = useState(agent?.instructions ?? "");
const [includeToolSchemas, setIncludeToolSchemas] = useState(Boolean(agent?.compilationSettings?.includeToolSchemas));

useEffect(() => {
  setName(agent?.name ?? "");
  setRole(agent?.role ?? "");
  setInstructions(agent?.instructions ?? "");
  setIncludeToolSchemas(Boolean(agent?.compilationSettings?.includeToolSchemas));
}, [agent?.id, agent?.name, agent?.role, agent?.instructions, agent?.compilationSettings]);
```

Replace read-only fields with editable fields:

```tsx
<TextField fullWidth label="Agent name" onChange={(event) => setName(event.target.value)} size="small" value={name} />
<TextField fullWidth label="Role" minRows={5} multiline onChange={(event) => setRole(event.target.value)} value={role} />
<TextField fullWidth label="Instructions" minRows={8} multiline onChange={(event) => setInstructions(event.target.value)} value={instructions} />
<Button
  disabled={!agent}
  onClick={() => onSaveAgent({
    name,
    role,
    instructions,
    compilationSettings: { ...agent?.compilationSettings, includeToolSchemas }
  })}
  variant="contained"
>
  Save manifest
</Button>
```

Replace the disabled switch:

```tsx
<FormControlLabel
  control={<Switch checked={includeToolSchemas} onChange={(event) => setIncludeToolSchemas(event.target.checked)} size="small" />}
  label="Include tool schemas"
/>
```

Add pin controls inside each pinned resource card:

```tsx
<Stack direction="row" spacing={0.5}>
  <Button onClick={() => onReorderPin(pin.id, "up")} size="small">Up</Button>
  <Button onClick={() => onReorderPin(pin.id, "down")} size="small">Down</Button>
  <Button color="error" onClick={() => onRemovePin(pin.id)} size="small">Remove</Button>
</Stack>
```

Add error display:

```tsx
{writeError ? <Typography color="error" variant="caption">{writeError}</Typography> : null}
```

- [ ] **Step 3: Add resource version creation form**

Inside `SidePanelEditor`, add state:

```tsx
const [versionResourceId, setVersionResourceId] = useState("");
const [versionBody, setVersionBody] = useState("");
const [versionSchema, setVersionSchema] = useState("{}");
const [versionSummary, setVersionSummary] = useState("");
const [versionError, setVersionError] = useState<string | null>(null);
```

Add the form below pinned resources:

```tsx
<Divider />
<Box component="form" onSubmit={(event) => {
  event.preventDefault();
  try {
    const schema = JSON.parse(versionSchema) as Record<string, unknown>;
    onCreateResourceVersion(versionResourceId, {
      body: versionBody,
      schema,
      change_summary: versionSummary
    });
    setVersionError(null);
  } catch {
    setVersionError("Schema must be valid JSON.");
  }
}}>
  <Stack spacing={1}>
    <Typography component="h3" sx={{ fontSize: "0.875rem", fontWeight: 700 }}>
      New resource version
    </Typography>
    <TextField label="Resource" onChange={(event) => setVersionResourceId(event.target.value)} select size="small" value={versionResourceId || resources[0]?.id || ""}>
      {resources.map((resource) => <MenuItem key={resource.id} value={resource.id}>{resource.title}</MenuItem>)}
    </TextField>
    <TextField label="Body" minRows={4} multiline onChange={(event) => setVersionBody(event.target.value)} size="small" value={versionBody} />
    <TextField label="Schema JSON" minRows={3} multiline onChange={(event) => setVersionSchema(event.target.value)} size="small" value={versionSchema} />
    <TextField label="Change summary" onChange={(event) => setVersionSummary(event.target.value)} size="small" value={versionSummary} />
    {versionError ? <Typography color="error" variant="caption">{versionError}</Typography> : null}
    <Button disabled={!resources.length} type="submit" variant="outlined">Create version</Button>
  </Stack>
</Box>
```

Add `MenuItem` import from MUI.

- [ ] **Step 4: Wire save, pin, remove, reorder, and resource version actions in shell**

In `ForgeShell`, add helper functions:

```tsx
function patchSelectedAgent(pins = selectedAgent?.pins) {
  if (!selectedAgent) {
    return;
  }
  void dispatch(updateAgentThunk({
    agentId: selectedAgent.id,
    patch: {
      pins: (pins ?? selectedAgent.pins).map((pin, index) => ({
        resourceVersionId: pin.resourceVersionId,
        sortOrder: index
      }))
    }
  }));
}

function pinResource(resource: Resource) {
  if (!selectedAgent || !resource.latest_version) {
    return;
  }
  const existing = selectedAgent.pins.some((pin) => pin.resourceVersionId === resource.latest_version?.id);
  if (existing) {
    return;
  }
  const pins = [
    ...selectedAgent.pins.map((pin, index) => ({ resourceVersionId: pin.resourceVersionId, sortOrder: index })),
    { resourceVersionId: resource.latest_version.id, sortOrder: selectedAgent.pins.length }
  ];
  void dispatch(updateAgentThunk({ agentId: selectedAgent.id, patch: { pins } }));
}

function removePin(pinId: UUID) {
  if (!selectedAgent) {
    return;
  }
  const pins = selectedAgent.pins
    .filter((pin) => pin.id !== pinId)
    .map((pin, index) => ({ resourceVersionId: pin.resourceVersionId, sortOrder: index }));
  void dispatch(updateAgentThunk({ agentId: selectedAgent.id, patch: { pins } }));
}

function reorderPin(pinId: UUID, direction: "up" | "down") {
  if (!selectedAgent) {
    return;
  }
  const ordered = [...selectedAgent.pins].sort((first, second) => first.sortOrder - second.sortOrder);
  const index = ordered.findIndex((pin) => pin.id === pinId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= ordered.length) {
    return;
  }
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  const pins = ordered.map((pin, sortOrder) => ({ resourceVersionId: pin.resourceVersionId, sortOrder }));
  void dispatch(updateAgentThunk({ agentId: selectedAgent.id, patch: { pins } }));
}
```

Update component usage:

```tsx
<ResourceLibrary
  onCreateResource={(request) => void dispatch(createResourceThunk(request))}
  onPinResource={pinResource}
  organizationId={organizationId}
  resources={resources}
  selectedAgentId={selectedAgent?.id ?? null}
/>
```

Update side panel usage:

```tsx
<SidePanelEditor
  agent={selectedAgent}
  onCreateResourceVersion={(resourceId, request) => void dispatch(createResourceVersionThunk({ resourceId, request }))}
  onRemovePin={removePin}
  onReorderPin={reorderPin}
  onSaveAgent={(patch) => selectedAgent ? void dispatch(updateAgentThunk({ agentId: selectedAgent.id, patch })) : undefined}
  resources={resources}
  selectedNodeId={selectedNodeId}
  writeError={writeError}
/>
```

- [ ] **Step 5: Run frontend build and tests**

Run:

```bash
cd frontend && npm test -- src/store/builderSlice.test.ts
cd frontend && npm run build
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/library/ResourceLibrary.tsx frontend/src/components/editor/SidePanelEditor.tsx frontend/src/components/layout/ForgeShell.tsx
git commit -m "feat: wire manifest editing and resource pinning"
```

---

### Task 11: Compile Preview and Assisted Upgrade Apply UI

**Files:**
- Create: `frontend/src/components/compile/CompilePanel.tsx`
- Modify: `frontend/src/components/upgrades/UpgradePanel.tsx`
- Modify: `frontend/src/components/layout/ForgeShell.tsx`

**Assigned agent:** coding

- [ ] **Step 1: Create compile panel**

Create `frontend/src/components/compile/CompilePanel.tsx`:

```tsx
"use client";

import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import type { CompileResponse, UUID } from "@/lib/api/types";

export default function CompilePanel({
  agentId,
  compilePreview,
  onCompile,
  writeError
}: {
  agentId: UUID | null;
  compilePreview: CompileResponse | null;
  onCompile: () => void;
  writeError: string | null;
}) {
  return (
    <Box component="section" aria-label="Compile preview" sx={{ bgcolor: "background.paper", borderLeft: { lg: "1px solid #dbe3ef" }, borderTop: "1px solid #dbe3ef", p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
        <Typography component="h2" sx={{ flex: 1 }} variant="h2">
          Compile
        </Typography>
        {compilePreview ? <Chip label={new Date(compilePreview.compiledAt).toLocaleString()} size="small" /> : null}
        <Button disabled={!agentId} onClick={onCompile} size="small" startIcon={<PlayArrowIcon />} variant="outlined">
          Preview
        </Button>
      </Stack>
      {writeError ? <Typography color="error" variant="caption">{writeError}</Typography> : null}
      {compilePreview ? (
        <Box component="pre" sx={{ bgcolor: "#0f172a", borderRadius: 1, color: "#e2e8f0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", fontSize: "0.75rem", lineHeight: 1.6, maxHeight: 220, overflow: "auto", p: 1.25, whiteSpace: "pre-wrap" }}>
          {compilePreview.compiledPrompt}
        </Box>
      ) : (
        <Typography color="text.secondary" variant="body2">
          Compile the selected agent to preview the portable prompt.
        </Typography>
      )}
    </Box>
  );
}
```

- [ ] **Step 2: Update upgrade panel for fetching and applying**

Modify `UpgradePanel` props:

```tsx
export default function UpgradePanel({
  onApplySelected,
  onRefresh,
  upgrades
}: {
  onApplySelected: (upgrades: ApplyUpgradeSelection[]) => void;
  onRefresh: () => void;
  upgrades: UpgradeRow[];
}) {
```

Add imports:

```tsx
import RefreshIcon from "@mui/icons-material/Refresh";
import { Button, Checkbox } from "@mui/material";
import type { ApplyUpgradeSelection, ResourceType, UpgradeRow, UUID } from "@/lib/api/types";
```

Add state:

```tsx
const [selectedPinIds, setSelectedPinIds] = useState<Set<UUID>>(new Set());
```

Add header buttons:

```tsx
<Button onClick={onRefresh} size="small" startIcon={<RefreshIcon />} variant="outlined">
  Refresh
</Button>
<Button
  disabled={!selectedPinIds.size}
  onClick={() => {
    onApplySelected(upgrades
      .filter((upgrade) => selectedPinIds.has(upgrade.pinId))
      .map((upgrade) => ({ pinId: upgrade.pinId, targetVersionId: upgrade.latestVersionId })));
    setSelectedPinIds(new Set());
  }}
  size="small"
  variant="contained"
>
  Apply
</Button>
```

Add checkbox to each upgrade row:

```tsx
<Checkbox
  checked={selectedPinIds.has(upgrade.pinId)}
  onChange={(event) => {
    const next = new Set(selectedPinIds);
    if (event.target.checked) {
      next.add(upgrade.pinId);
    } else {
      next.delete(upgrade.pinId);
    }
    setSelectedPinIds(next);
  }}
  size="small"
/>
```

- [ ] **Step 3: Wire compile and upgrade callbacks in shell**

In `ForgeShell`, import:

```tsx
import CompilePanel from "@/components/compile/CompilePanel";
import { applyUpgradesThunk, compileAgentThunk, fetchUpgradesThunk } from "@/store/builderSlice";
```

Read `compilePreview`, `writeError` from builder state:

```tsx
const { agents, compilePreview, error, organizationId, resources, selectedAgentId, selectedNodeId, status, upgrades, writeError } = useSelector(
  (state: RootState) => state.builder
);
```

Update right stack rows:

```tsx
gridTemplateRows: "auto minmax(0, 1fr) auto auto",
```

Render compile panel before upgrades:

```tsx
<CompilePanel
  agentId={selectedAgent?.id ?? null}
  compilePreview={compilePreview}
  onCompile={() => selectedAgent ? void dispatch(compileAgentThunk(selectedAgent.id)) : undefined}
  writeError={writeError}
/>
<UpgradePanel
  onApplySelected={(selectedUpgrades) => selectedAgent ? void dispatch(applyUpgradesThunk({ agentId: selectedAgent.id, request: { upgrades: selectedUpgrades } })) : undefined}
  onRefresh={() => selectedAgent ? void dispatch(fetchUpgradesThunk(selectedAgent.id)) : undefined}
  upgrades={upgrades}
/>
```

Add automatic upgrade refresh when selected agent changes:

```tsx
useEffect(() => {
  if (selectedAgentId) {
    void dispatch(fetchUpgradesThunk(selectedAgentId));
  }
}, [dispatch, selectedAgentId]);
```

- [ ] **Step 4: Build frontend**

Run:

```bash
cd frontend && npm run build
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/compile/CompilePanel.tsx frontend/src/components/upgrades/UpgradePanel.tsx frontend/src/components/layout/ForgeShell.tsx
git commit -m "feat: add compile preview and upgrade apply ui"
```

---

### Task 12: AI Draft Save and Expansion Refresh

**Files:**
- Modify: `frontend/src/components/ai/AuthoringPanel.tsx`
- Modify: `frontend/src/components/layout/ForgeShell.tsx`
- Modify: `frontend/src/store/builderSlice.ts`

**Assigned agent:** coding

- [ ] **Step 1: Add builder reload action after AI changes**

Reuse `loadBuilderData` after AI resource expansion and draft save. No new thunk is needed unless code readability suffers. Keep all saved AI output flowing through `createResourceThunk`, `createAgentThunk`, and `loadBuilderData`.

Add these type guards in `AuthoringPanel.tsx`:

```tsx
type DraftResource = {
  resource_type?: "skill" | "ruleset" | "tool";
  title?: string;
  description?: string;
  body?: string;
  schema?: Record<string, unknown>;
};

type DraftAgentResult = {
  title?: string;
  role?: string;
  instructions?: string;
  resources?: DraftResource[];
};

function isDraftAgentResult(result: unknown): result is DraftAgentResult {
  return Boolean(result && typeof result === "object" && "title" in result && "role" in result);
}
```

- [ ] **Step 2: Add save draft callback props**

Change `AuthoringPanelProps`:

```tsx
interface AuthoringPanelProps {
  onSaveDraftAgent: (result: DraftAgentResult) => void;
  onExpansionSaved: () => void;
  organizationId: UUID | null;
  resources: Resource[];
}
```

After `submitAiJob`, trigger refresh for expansion jobs:

```tsx
if (job.status === "succeeded" && job.type === "expand_resource") {
  onExpansionSaved();
}
```

Render a save button for successful draft jobs:

```tsx
{mode === "draft" && lastJob?.status === "succeeded" && isDraftAgentResult(lastJob.result) ? (
  <Button onClick={() => onSaveDraftAgent(lastJob.result)} variant="outlined">
    Save draft as agent
  </Button>
) : null}
```

- [ ] **Step 3: Wire save draft in shell**

In `ForgeShell`, add:

```tsx
async function saveDraftAgent(result: DraftAgentResult) {
  if (!organizationId) {
    return;
  }
  const createdResources = [];
  for (const draftResource of result.resources ?? []) {
    if (!draftResource.title || !draftResource.resource_type) {
      continue;
    }
    const action = await dispatch(createResourceThunk({
      organization: organizationId,
      resource_type: draftResource.resource_type,
      title: draftResource.title,
      description: draftResource.description ?? "",
      body: draftResource.body ?? "",
      schema: draftResource.schema ?? {}
    }));
    if (createResourceThunk.fulfilled.match(action)) {
      createdResources.push(action.payload);
    }
  }
  await dispatch(createAgentThunk({
    organizationId,
    name: result.title ?? "Generated Agent",
    role: result.role ?? "",
    instructions: result.instructions ?? "",
    pins: createdResources
      .filter((resource) => resource.latest_version)
      .map((resource, sortOrder) => ({
        resourceVersionId: resource.latest_version!.id,
        sortOrder
      })),
    canvas: { nodes: [], edges: [] },
    compilationSettings: { includeToolSchemas: true }
  }));
  await dispatch(loadBuilderData());
}
```

Pass props:

```tsx
<AuthoringPanel
  onExpansionSaved={() => void dispatch(loadBuilderData())}
  onSaveDraftAgent={(result) => void saveDraftAgent(result)}
  organizationId={organizationId}
  resources={resources}
/>
```

If `DraftAgentResult` must be imported into `ForgeShell`, export it from `AuthoringPanel.tsx`:

```tsx
export type { DraftAgentResult };
```

- [ ] **Step 4: Build frontend**

Run:

```bash
cd frontend && npm run build
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ai/AuthoringPanel.tsx frontend/src/components/layout/ForgeShell.tsx frontend/src/store/builderSlice.ts
git commit -m "feat: save ai drafts into builder state"
```

---

### Task 13: API, Architecture, Agent Context, and Human Docs

**Files:**
- Modify: `API.md`
- Modify: `ARCHITECTURE.md`
- Modify: `CLAUDE.md`
- Modify: `CLAUDE.coding.md`
- Modify: `CLAUDE.testing.md`
- Modify: `CLAUDE.qa.md`
- Modify: `CLAUDE.ui_ux.md`
- Modify: `docs/features/backend-api.md`
- Modify: `docs/features/builder-ui.md`
- Modify: `docs/features/tenancy.md`
- Modify: `docs/guides/getting-started.md`
- Modify: `docs/CHANGELOG.md`

**Assigned agent:** coding

- [ ] **Step 1: Update API auth contract**

In `API.md`, replace the Authentication section with:

```markdown
## Authentication

`GET /api/health/`, `POST /api/auth/signup/`, `POST /api/auth/login/`,
`POST /api/auth/refresh/`, `POST /api/auth/logout/`,
`GET /api/invites/{token}/`, and `POST /api/invites/{token}/accept/` are public
or refresh-cookie based as documented below. All other v1 API routes require a
JWT access token in the `Authorization: Bearer <access>` header.

Login, signup, invite acceptance, and refresh return a short-lived access token
in the JSON response. The refresh token is stored in an HttpOnly cookie named
`forge_refresh` scoped to `/api/auth/`.

Tenant-owned responses must be scoped to the acting user's organization
membership and optional team permissions. Cross-tenant reads, writes,
compilation, upgrade actions, and AI jobs must be rejected before serialization
or mutation.
```

Add endpoint rows:

```markdown
| POST | `/api/auth/signup/` | Create a user, organization, owner membership, and token pair |
| POST | `/api/auth/login/` | Issue token pair for an existing user |
| POST | `/api/auth/refresh/` | Rotate refresh cookie and return a new access token |
| POST | `/api/auth/logout/` | Blacklist/clear refresh cookie |
| GET | `/api/auth/me/` | Return current user and memberships |
| POST | `/api/invites/` | Create a copyable invite link |
| GET | `/api/invites/{token}/` | Preview an invite link |
| POST | `/api/invites/{token}/accept/` | Accept an invite and issue auth tokens |
```

Document the request/response shapes from the approved design spec with exact JSON examples for signup, login, refresh, logout, me, invite create, invite preview, and invite accept.

- [ ] **Step 2: Update architecture**

In `ARCHITECTURE.md`, update Auth & Permissions:

```markdown
All protected endpoints use JWT access tokens through DRF Simple JWT. Refresh
tokens live in the HttpOnly `forge_refresh` cookie and are rotated by
`POST /api/auth/refresh/`. The frontend stores access tokens in memory only and
restores them by calling refresh on app bootstrap.

Signup creates a user, organization, and owner membership. Organization
owners/admins create copyable invite links; accepting an invite creates or joins
a user membership. Tenant-owned records remain filtered by organization
membership at the view and service boundary.
```

Update Request / Execution Flow steps 1-2 to mention login/signup/invite and bearer tokens. Remove Open Questions that claim onboarding and write flows are deferred once implementation is complete.

- [ ] **Step 3: Update agent context files**

In `CLAUDE.md`, add:

```markdown
- DRF auth is JWT-based. Frontend access tokens stay in memory; refresh tokens
  are HttpOnly cookies scoped to `/api/auth/`.
- Copyable invite links are the first onboarding mechanism; no SMTP delivery is
  required for v1.
```

In `CLAUDE.coding.md`, add:

```markdown
- Every protected frontend API call must use `frontend/src/lib/api/client.ts` so
  bearer headers and refresh retry behavior stay centralized.
- Do not store access or refresh tokens in `localStorage`, `sessionStorage`, or
  Redux-persisted state.
```

In `CLAUDE.testing.md`, add:

```markdown
- Auth changes require tests for signup, login, refresh, logout, invite
  acceptance, and at least one protected endpoint using a bearer token.
```

In `CLAUDE.qa.md`, replace the old test credentials note with:

```markdown
Create test users through `/signup` or `/invite/{token}`. Verify logout clears
the browser session and a page refresh restores auth only when the refresh
cookie is valid.
```

In `CLAUDE.ui_ux.md`, add:

```markdown
- Auth and invite screens should use the same restrained MUI style as the
  builder and should route successful users back to `/builder`.
```

- [ ] **Step 4: Update human docs**

In `docs/features/builder-ui.md`, replace the "Direct pinning..." sentence with:

```markdown
Users can create agents and resources, save manifest edits, create new resource
versions, pin exact resource versions, compile prompt previews, fetch/apply
assisted upgrades, and save AI-generated drafts into real builder records.
```

Add `/guide`, `/login`, `/signup`, and `/invite/[token]` to relevant docs.

In `docs/guides/getting-started.md`, update onboarding steps:

```markdown
1. Open `/signup`, create a user, and create the first organization.
2. Use the builder header to open the guide or sign out.
3. Owners/admins can create copyable invite links for teammates.
4. Invite recipients open `/invite/<token>` and accept the invite.
```

In `docs/CHANGELOG.md`, add under `## 2026-05-30`:

```markdown
- Add JWT signup/login/refresh/logout APIs, copyable invite onboarding, and
  protected builder access.
- Wire builder write flows for resource creation, resource version creation,
  agent creation, manifest saving, exact resource-version pinning, compile
  previews, assisted upgrade application, and AI draft saving.
- Add an in-app `/guide` page linked from the builder header.
```

- [ ] **Step 5: Verify docs references**

Run:

```bash
rg -n "session or basic|not wired|deferred until auth|does not yet wire|Create users through Django admin" API.md ARCHITECTURE.md CLAUDE*.md docs
```

Expected: no stale statements describing auth as session/basic or write flows as unwired.

- [ ] **Step 6: Commit**

```bash
git add API.md ARCHITECTURE.md CLAUDE.md CLAUDE.coding.md CLAUDE.testing.md CLAUDE.qa.md CLAUDE.ui_ux.md docs/features/backend-api.md docs/features/builder-ui.md docs/features/tenancy.md docs/guides/getting-started.md docs/CHANGELOG.md
git commit -m "docs: document auth onboarding and builder writes"
```

---

### Task 14: Full Verification and Manual QA

**Files:**
- Modify: `HANDOFF.md` if present or create it with the verification summary

**Assigned agent:** qa

- [ ] **Step 1: Run backend migrations and tests**

Run:

```bash
cd backend && python manage.py migrate
cd backend && python -m pytest
```

Expected: all migrations apply and all tests pass.

- [ ] **Step 2: Run frontend tests and build**

Run:

```bash
cd frontend && npm test
cd frontend && npm run build
```

Expected: all Vitest tests pass and Next.js builds successfully.

- [ ] **Step 3: Run full stack locally**

Run:

```bash
docker compose up --build
```

Expected:
- Backend health check passes on `http://localhost:52143/api/health/`.
- Frontend serves on `http://localhost:52144`.
- `/builder` redirects signed-out users to `/login`.

- [ ] **Step 4: Manual auth and invite QA**

In the browser:

1. Open `http://localhost:52144/signup`.
2. Create `owner@example.com` with password `password12345` and organization `Acme`.
3. Confirm redirect to `/builder`.
4. Create a copyable invite link for role `editor`.
5. Sign out.
6. Open the invite link.
7. Accept as `editor@example.com` with password `password12345`.
8. Confirm redirect to `/builder`.
9. Refresh the page and confirm auth restores from the refresh cookie.
10. Sign out and confirm `/builder` redirects to `/login`.

- [ ] **Step 5: Manual builder write QA**

In the browser as a signed-in user:

1. Create a skill resource titled `Test Authoring`.
2. Create an agent titled `Review Agent`.
3. Pin the latest `Test Authoring` version to `Review Agent`.
4. Edit the agent role and instructions, then save.
5. Create a new version of `Test Authoring`.
6. Refresh upgrades and confirm one outdated pin appears.
7. Preview the diff and apply the upgrade.
8. Compile the agent and confirm the prompt preview contains the upgraded body.
9. Generate an AI draft and save it as an agent.
10. Open `/guide` from the builder header and return to `/builder`.

- [ ] **Step 6: Record verification**

Create or append `HANDOFF.md`:

```markdown
# Handoff

## Completed
- JWT auth and copyable invite onboarding implemented.
- Protected builder route implemented.
- Builder write suite implemented: create resources, create versions, create agents, save manifests, pin/reorder/remove resources, compile previews, assisted upgrade apply, and AI draft save.
- In-app guide and human docs updated.

## Verification
- `cd backend && python manage.py migrate`
- `cd backend && python -m pytest`
- `cd frontend && npm test`
- `cd frontend && npm run build`
- Manual QA: signup, invite acceptance, resource creation, agent creation, pinning, version creation, upgrade apply, compile preview, AI draft save, guide navigation.

## Notes
- Forge still builds and compiles agent definitions; it does not execute agents or tool schemas.
- Invite links are copyable URLs. SMTP delivery is not part of this release.
```

- [ ] **Step 7: Commit verification note**

```bash
git add HANDOFF.md
git commit -m "docs: record auth and builder write verification"
```

---

## Self-Review

- **Spec coverage:** The tasks cover JWT auth, refresh-cookie storage, signup/login/refresh/logout/me, copyable invite links, protected builder access, create/edit/pin/compile/upgrade/AI-save builder writes, `/guide`, API docs, architecture docs, human docs, and QA verification.
- **Placeholder scan:** No unresolved implementation markers are intentionally left in this plan.
- **Type consistency:** Backend payload names match the approved spec and existing API conventions: `organizationId`, `teamId`, `resourceVersionId`, `sortOrder`, `compilationSettings`, and `forge_refresh`. Frontend request/response types are introduced before thunks and components reference them.
- **Scope check:** This is large but coherent because auth restoration is a prerequisite for every builder write flow, and the requested write suite needs one shared API client/state foundation.
