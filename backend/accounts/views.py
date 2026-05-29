"""Tenancy API views."""

from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.serializers import MembershipSerializer


class TenancyContextView(APIView):
    def get(self, request):
        memberships = (
            request.user.memberships.select_related("organization", "team")
            .order_by("organization__name", "team__name")
        )
        return Response({"memberships": MembershipSerializer(memberships, many=True).data})
