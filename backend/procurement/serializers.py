from rest_framework import serializers

from vendors.serializers import VendorListSerializer
from .models import ProcurementRequest, RequestResponse, AIAlert


class RequestResponseSerializer(serializers.ModelSerializer):
    vendor = VendorListSerializer(read_only=True)
    request_no = serializers.CharField(source='request.no', read_only=True)

    class Meta:
        model = RequestResponse
        fields = [
            'id', 'request', 'request_no', 'vendor',
            'status', 'message', 'proposed_price', 'proposed_days',
            'match_score', 'match_reasons',
            'sent_at', 'responded_at',
        ]
        read_only_fields = ['id', 'sent_at', 'request', 'vendor',
                            'match_score', 'match_reasons']


class ProcurementRequestSerializer(serializers.ModelSerializer):
    responses        = RequestResponseSerializer(many=True, read_only=True)
    accepted_count   = serializers.SerializerMethodField()
    declined_count   = serializers.SerializerMethodField()
    pending_count    = serializers.SerializerMethodField()
    buyer_name       = serializers.CharField(source='buyer.full_name', read_only=True)
    buyer_org        = serializers.CharField(source='buyer.organization.name',
                                              read_only=True, default='')

    class Meta:
        model = ProcurementRequest
        fields = [
            'id', 'no', 'buyer', 'buyer_name', 'buyer_org',
            'product_name', 'description', 'qty', 'unit',
            'budget_min', 'budget_max', 'deadline',
            'delivery_address', 'urgency', 'payment_terms', 'technical_specs',
            'contact_name', 'contact_phone', 'contact_email',
            'status', 'responses',
            'accepted_count', 'declined_count', 'pending_count',
            'awarded_response', 'awarded_contract',
            'created_at', 'sent_at',
        ]
        read_only_fields = ['id', 'no', 'buyer', 'created_at', 'sent_at',
                            'responses', 'awarded_response', 'awarded_contract']

    def get_accepted_count(self, obj):
        return obj.responses.filter(status=RequestResponse.Status.ACCEPTED).count()

    def get_declined_count(self, obj):
        return obj.responses.filter(status=RequestResponse.Status.DECLINED).count()

    def get_pending_count(self, obj):
        return obj.responses.filter(status=RequestResponse.Status.PENDING).count()


class CreateRequestSerializer(serializers.ModelSerializer):
    """Yangi so'rov yaratish (broadcast bilan)."""
    auto_broadcast = serializers.BooleanField(default=True, write_only=True,
        help_text="True bo'lsa, AI mos sotuvchilarni topib avtomatik jo'natadi")

    class Meta:
        model = ProcurementRequest
        fields = [
            'product_name', 'description', 'qty', 'unit',
            'budget_min', 'budget_max', 'deadline',
            'delivery_address', 'urgency', 'payment_terms', 'technical_specs',
            'contact_name', 'contact_phone', 'contact_email',
            'auto_broadcast',
        ]


class AIAlertSerializer(serializers.ModelSerializer):
    contract_no = serializers.CharField(source='contract.no', read_only=True, default='')
    type_label  = serializers.CharField(source='get_type_display', read_only=True)
    level_label = serializers.CharField(source='get_level_display', read_only=True)
    contract_subject = serializers.CharField(source='contract.subject', read_only=True, default='')
    resolved_by_name = serializers.SerializerMethodField()

    class Meta:
        model = AIAlert
        fields = ['id', 'type', 'type_label', 'level', 'level_label',
                  'text', 'contract', 'contract_no', 'contract_subject', 'confidence',
                  'detected_at', 'is_resolved', 'resolved_by_name', 'resolved_at',
                  'resolution_note', 'created_at']
        read_only_fields = ['id', 'created_at', 'is_resolved', 'resolved_by_name',
                            'resolved_at', 'resolution_note']

    def get_resolved_by_name(self, obj):
        u = obj.resolved_by
        return (u.full_name or u.username) if u else ''
