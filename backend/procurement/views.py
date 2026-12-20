from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination

from vendors.models import VendorProfile
from ai_services.matching import match_vendors_for_request
from .models import ProcurementRequest, RequestResponse, AIAlert
from .serializers import (
    ProcurementRequestSerializer, CreateRequestSerializer,
    RequestResponseSerializer, AIAlertSerializer,
)


class ProcurementRequestViewSet(viewsets.ModelViewSet):
    queryset = ProcurementRequest.objects.select_related('buyer', 'buyer__organization') \
                                            .prefetch_related('responses__vendor__organization')
    serializer_class = ProcurementRequestSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ['status', 'buyer']
    search_fields = ['no', 'product_name', 'description']
    ordering = ['-created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        u = self.request.user
        # Buyurtmachi — faqat o'z so'rovlari; sotuvchi — unga jo'natilgani; admin/nazorat — barchasi.
        if u.role == u.Role.BUYER:
            return qs.filter(buyer=u)
        if u.role == u.Role.SELLER:
            vendor = getattr(u.organization, 'vendor_profile', None) if u.organization else None
            if vendor:
                return qs.filter(responses__vendor=vendor).distinct()
            return qs.none()
        return qs

    def get_serializer_class(self):
        if self.action == 'create':
            return CreateRequestSerializer
        return ProcurementRequestSerializer

    def create(self, request, *args, **kwargs):
        ser = CreateRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        auto_broadcast = ser.validated_data.pop('auto_broadcast', True)

        proc_req = ProcurementRequest.objects.create(
            buyer=request.user, **ser.validated_data,
        )

        if auto_broadcast:
            self._broadcast(proc_req)

        return Response(ProcurementRequestSerializer(proc_req).data,
                        status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def broadcast(self, request, pk=None):
        """Mavjud loyiha so'rovini AI orqali tanlangan sotuvchilarga jo'natish."""
        proc_req = self.get_object()
        if proc_req.status != ProcurementRequest.Status.DRAFT:
            return Response({'detail': 'Faqat loyiha holatidagi so\'rov yuborilishi mumkin'},
                            status=400)
        responses = self._broadcast(proc_req)
        return Response({
            'request': ProcurementRequestSerializer(proc_req).data,
            'broadcasted_to': len(responses),
        })

    def _broadcast(self, proc_req: ProcurementRequest):
        matches = match_vendors_for_request(proc_req)
        responses = []
        for m in matches:
            try:
                vendor = VendorProfile.objects.get(id=m['vendor_id'])
            except VendorProfile.DoesNotExist:
                continue
            r = RequestResponse.objects.create(
                request=proc_req, vendor=vendor,
                match_score=m.get('score'), match_reasons=m.get('reasons', []),
            )
            responses.append(r)

        proc_req.status = ProcurementRequest.Status.SENT
        proc_req.sent_at = timezone.now()
        proc_req.save(update_fields=['status', 'sent_at', 'updated_at'])
        return responses

    @action(detail=True, methods=['get'])
    def responses(self, request, pk=None):
        return Response(RequestResponseSerializer(
            self.get_object().responses.all(), many=True).data)

    @action(detail=True, methods=['post'])
    def award(self, request, pk=None):
        """Qabul qilingan takliflardan birini g'olib deb e'lon qilish."""
        proc_req = self.get_object()
        response_id = request.data.get('response_id')
        try:
            chosen = proc_req.responses.get(id=response_id,
                                              status=RequestResponse.Status.ACCEPTED)
        except RequestResponse.DoesNotExist:
            return Response({'detail': 'Qabul qilingan javob topilmadi'}, status=404)

        proc_req.awarded_response = chosen
        proc_req.status = ProcurementRequest.Status.AWARDED
        proc_req.save(update_fields=['awarded_response', 'status', 'updated_at'])
        return Response(ProcurementRequestSerializer(proc_req).data)


class RequestResponseViewSet(viewsets.ModelViewSet):
    """Sotuvchi javob beradi (qabul/rad), buyurtmachi o'qiy oladi."""
    queryset = RequestResponse.objects.select_related('request', 'vendor__organization')
    serializer_class = RequestResponseSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ['status', 'vendor', 'request']

    @action(detail=True, methods=['post'])
    def accept(self, request, pk=None):
        resp = self.get_object()
        resp.status = RequestResponse.Status.ACCEPTED
        resp.message = request.data.get('message', '')
        resp.proposed_price = request.data.get('proposed_price') or None
        resp.proposed_days  = request.data.get('proposed_days') or None
        resp.responded_at = timezone.now()
        resp.save()
        return Response(RequestResponseSerializer(resp).data)

    @action(detail=True, methods=['post'])
    def decline(self, request, pk=None):
        resp = self.get_object()
        resp.status = RequestResponse.Status.DECLINED
        resp.message = request.data.get('message', '')
        resp.responded_at = timezone.now()
        resp.save()
        return Response(RequestResponseSerializer(resp).data)


class AlertPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = 'page_size'
    max_page_size = 500


class AIAlertViewSet(viewsets.ModelViewSet):
    """Sotuvchi ogohlantirishlarni ko'rmaydi; o'zgartirish faqat nazorat organi va admin uchun."""
    queryset = AIAlert.objects.select_related('contract', 'resolved_by').all()
    serializer_class = AIAlertSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = AlertPagination
    filterset_fields = ['level', 'type', 'is_resolved']
    search_fields = ['text', 'contract__no', 'contract__subject']
    ordering = ['-detected_at']

    def _is_inspector(self):
        u = self.request.user
        return u.role in (u.Role.INSPECTOR, u.Role.ADMIN)

    def get_queryset(self):
        u = self.request.user
        if u.role == u.Role.SELLER:
            return AIAlert.objects.none()
        return super().get_queryset()

    def check_permissions(self, request):
        super().check_permissions(request)
        if request.method not in permissions.SAFE_METHODS and not self._is_inspector():
            self.permission_denied(request, message='Faqat nazorat organi ogohlantirishlarni o\'zgartira oladi.')

    @action(detail=True, methods=['post'])
    def resolve(self, request, pk=None):
        alert = self.get_object()
        alert.is_resolved = True
        alert.resolved_by = request.user
        alert.resolved_at = timezone.now()
        alert.resolution_note = (request.data.get('note') or '').strip()
        alert.save(update_fields=['is_resolved', 'resolved_by', 'resolved_at', 'resolution_note'])
        return Response(self.get_serializer(alert).data)

    @action(detail=True, methods=['post'])
    def reopen(self, request, pk=None):
        alert = self.get_object()
        alert.is_resolved = False
        alert.resolved_by = None
        alert.resolved_at = None
        alert.resolution_note = ''
        alert.save(update_fields=['is_resolved', 'resolved_by', 'resolved_at', 'resolution_note'])
        return Response(self.get_serializer(alert).data)
