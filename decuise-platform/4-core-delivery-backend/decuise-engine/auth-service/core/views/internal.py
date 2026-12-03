from django.contrib.auth import get_user_model
from django.core.paginator import EmptyPage, Paginator
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from ..serializers import UserSerializer

User = get_user_model()


@api_view(["GET"])
@permission_classes([AllowAny])
def list_restaurant_users(request):
    """Internal: list auth users with is_restaurant=True (for restaurant-service seed)."""
    users = User.objects.filter(is_restaurant=True).order_by("id")
    return Response({"data": UserSerializer(users, many=True).data})


@api_view(["GET"])
@permission_classes([AllowAny])
def list_driver_users(request):
    """Internal: list auth users with is_driver=True (for delivery-service seed/sync)."""
    users = User.objects.filter(is_driver=True).order_by("id")
    return Response({"data": UserSerializer(users, many=True).data})


@api_view(["GET"])
@permission_classes([AllowAny])
def get_user_internal(request, user_id):
    """Internal: fetch user by id for service-to-service calls."""
    user = User.objects.filter(id=user_id).first()
    if user is None:
        return Response(
            {"data": {"user": None}, "error": "User not found"},
            status=status.HTTP_404_NOT_FOUND,
        )
    return Response({"data": {"user": UserSerializer(user).data}})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def list_all_users(request):
    """Admin: list all users with pagination and optional role filtering.

    Query params:
      - page (int, default=1)
      - page_size (int, default=20, max=100)
      - role (str, optional) — one of: customer, restaurant, driver, superuser
    """
    # Only superusers can list all users
    user = request.user
    if not user or not user.is_authenticated or not user.is_superuser:
        return Response(
            {"error": "Forbidden. Superuser access required."},
            status=status.HTTP_403_FORBIDDEN,
        )

    # Role filter
    role = request.query_params.get("role")
    qs = User.objects.all().order_by("-id")
    if role == "customer":
        qs = qs.filter(is_customer=True)
    elif role == "restaurant":
        qs = qs.filter(is_restaurant=True)
    elif role == "driver":
        qs = qs.filter(is_driver=True)
    elif role == "superuser":
        qs = qs.filter(is_superuser=True)

    # Pagination
    page = int(request.query_params.get("page", 1))
    page_size = min(int(request.query_params.get("page_size", 20)), 100)
    paginator = Paginator(qs, page_size)

    try:
        page_obj = paginator.page(page)
    except EmptyPage:
        return Response(
            {
                "data": [],
                "total": paginator.count,
                "page": page,
                "page_size": page_size,
                "total_pages": paginator.num_pages,
            }
        )

    return Response(
        {
            "data": UserSerializer(page_obj.object_list, many=True).data,
            "total": paginator.count,
            "page": page,
            "page_size": page_size,
            "total_pages": paginator.num_pages,
        }
    )
