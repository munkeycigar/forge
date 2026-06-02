"""Tenancy and authentication API views."""

from django.contrib.auth import authenticate, login, logout
from django.utils.decorators import method_decorator
from django.utils.text import slugify
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Membership, Organization
from accounts.serializers import LoginSerializer, MembershipSerializer, UserSerializer


def _memberships_payload(user):
    memberships = (
        user.memberships.select_related("organization", "team")
        .order_by("organization__name", "team__name")
    )
    return MembershipSerializer(memberships, many=True).data


def _ensure_membership(user):
    """Guarantee the user can act in at least one organization.

    A logged-in user with no membership has no active organization, which leaves
    the whole builder disabled. Give first-time users a personal workspace.
    """

    if Membership.objects.filter(user=user).exists():
        return
    base = slugify(user.username) or "workspace"
    slug = base
    suffix = 1
    while Organization.objects.filter(slug=slug).exists():
        suffix += 1
        slug = f"{base}-{suffix}"
    organization = Organization.objects.create(name=f"{user.username}'s Workspace", slug=slug)
    Membership.objects.create(user=user, organization=organization, role=Membership.Role.OWNER)


class TenancyContextView(APIView):
    def get(self, request):
        memberships = (
            request.user.memberships.select_related("organization", "team")
            .order_by("organization__name", "team__name")
        )
        return Response({"memberships": MembershipSerializer(memberships, many=True).data})


@method_decorator(ensure_csrf_cookie, name="dispatch")
class MeView(APIView):
    """Current user probe. Also seeds the CSRF cookie for subsequent writes."""

    permission_classes = [AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({"detail": "Authentication required."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(
            {"user": UserSerializer(request.user).data, "memberships": _memberships_payload(request.user)}
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["username"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            return Response(
                {"detail": "Invalid username or password."}, status=status.HTTP_400_BAD_REQUEST
            )
        login(request, user)
        _ensure_membership(user)
        return Response({"user": UserSerializer(user).data, "memberships": _memberships_payload(user)})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)
