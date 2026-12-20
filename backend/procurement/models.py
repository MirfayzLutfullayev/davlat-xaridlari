from django.conf import settings
from django.db import models
from django.utils import timezone

from contracts.models import Contract
from vendors.models import VendorProfile


class ProcurementRequest(models.Model):
    """Xaridor (buyurtmachi) tomonidan yuborilgan umumiy so'rov.
    AI mos sotuvchilarni avtomatik tanlaydi va broadcast qiladi."""

    class Status(models.TextChoices):
        DRAFT     = 'draft',     'Loyiha'
        SENT      = 'sent',      'Yuborilgan'
        IN_REVIEW = 'in_review', 'Ko\'rib chiqilmoqda'
        AWARDED   = 'awarded',   'G\'olib aniqlandi'
        CANCELLED = 'cancelled', 'Bekor qilingan'

    class Urgency(models.TextChoices):
        LOW    = 'low',    'Past — 30+ kun'
        NORMAL = 'normal', 'Oddiy — 14-30 kun'
        HIGH   = 'high',   'Yuqori — 7-14 kun'
        URGENT = 'urgent', 'Shoshilinch — 7 kundan kam'

    no               = models.CharField('So\'rov №', max_length=40, unique=True)
    buyer            = models.ForeignKey(settings.AUTH_USER_MODEL,
                                          on_delete=models.PROTECT,
                                          related_name='procurement_requests')

    product_name     = models.CharField('Tovar/xizmat nomi', max_length=300)
    description      = models.TextField('Batafsil tavsif')
    qty              = models.PositiveIntegerField('Miqdori', default=1)
    unit             = models.CharField('O\'lchov birligi', max_length=20, default='dona')

    budget_min       = models.DecimalField('Byudjet (eng kam)', max_digits=18, decimal_places=2)
    budget_max       = models.DecimalField('Byudjet (eng yuqori)', max_digits=18, decimal_places=2)
    deadline         = models.DateField('Yetkazish muddati')
    delivery_address = models.CharField('Yetkazish manzili', max_length=400)
    urgency          = models.CharField('Shoshilinch', max_length=10,
                                          choices=Urgency.choices, default=Urgency.NORMAL)
    payment_terms    = models.CharField('To\'lov shartlari', max_length=80, blank=True)
    technical_specs  = models.TextField('Texnik talablar', blank=True)

    contact_name     = models.CharField('Mas\'ul shaxs F.I.SH', max_length=200)
    contact_phone    = models.CharField('Telefon', max_length=30)
    contact_email    = models.EmailField('Email', blank=True)

    status           = models.CharField('Holati', max_length=15,
                                          choices=Status.choices, default=Status.DRAFT)
    awarded_response = models.ForeignKey(
        'RequestResponse', null=True, blank=True, on_delete=models.SET_NULL,
        related_name='awarded_request',
        verbose_name='G\'olib taklif',
    )
    awarded_contract = models.ForeignKey(
        Contract, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='source_requests',
        verbose_name='Tuzilgan shartnoma',
    )

    created_at       = models.DateTimeField(auto_now_add=True)
    sent_at          = models.DateTimeField(null=True, blank=True)
    updated_at       = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Xarid so\'rovi'
        verbose_name_plural = 'Xarid so\'rovlari'

    def __str__(self):
        return f'{self.no} — {self.product_name[:60]}'

    def save(self, *args, **kwargs):
        if not self.no:
            from datetime import datetime
            self.no = f"SR-{datetime.now().year}-{int(timezone.now().timestamp()) % 100000:05d}"
        super().save(*args, **kwargs)


class RequestResponse(models.Model):
    """Sotuvchining xarid so'roviga javobi."""

    class Status(models.TextChoices):
        PENDING  = 'pending',  'Kutilmoqda'
        ACCEPTED = 'accepted', 'Qabul qildi'
        DECLINED = 'declined', 'Rad etdi'

    request        = models.ForeignKey(ProcurementRequest, on_delete=models.CASCADE,
                                         related_name='responses')
    vendor         = models.ForeignKey(VendorProfile, on_delete=models.CASCADE,
                                         related_name='request_responses')
    status         = models.CharField('Holat', max_length=10,
                                         choices=Status.choices, default=Status.PENDING)
    message        = models.TextField('Xabar', blank=True)
    proposed_price = models.DecimalField('Taklif etilgan narx', max_digits=18, decimal_places=2,
                                            null=True, blank=True)
    proposed_days  = models.PositiveIntegerField('Yetkazish kunlari', null=True, blank=True)
    match_score    = models.DecimalField('AI moslik bali', max_digits=5, decimal_places=2,
                                            null=True, blank=True)
    match_reasons  = models.JSONField('AI moslik sabablari', default=list, blank=True)

    sent_at        = models.DateTimeField('Yuborilgan vaqt', auto_now_add=True)
    responded_at   = models.DateTimeField('Javob vaqti', null=True, blank=True)

    class Meta:
        ordering = ['-match_score', 'sent_at']
        unique_together = ('request', 'vendor')
        verbose_name = 'So\'rov javobi'
        verbose_name_plural = 'So\'rov javoblari'

    def __str__(self):
        return f'{self.request.no} → {self.vendor.organization.name} [{self.status}]'


class AIAlert(models.Model):
    """AI tomonidan aniqlangan ogohlantirish."""

    class Level(models.TextChoices):
        HIGH   = 'high',   'Yuqori'
        MEDIUM = 'medium', 'O\'rta'
        LOW    = 'low',    'Past'

    class Type(models.TextChoices):
        PRICE_ANOMALY      = 'price_anomaly',     'Narx anomaliyasi'
        RESTRICTIVE_TERMS  = 'restrictive_terms', 'Cheklovchi shart'
        CONFLICT_INTEREST  = 'conflict_interest', 'Manfaatlar to\'qnashuvi'
        DELAY              = 'delay',             'Kechikish'
        REPEAT_PARTICIPANT = 'repeat',            'Takroriy ishtirokchilar'

    type        = models.CharField(max_length=25, choices=Type.choices)
    level       = models.CharField(max_length=10, choices=Level.choices)
    text        = models.TextField('Tavsif')
    contract    = models.ForeignKey(Contract, null=True, blank=True,
                                       on_delete=models.SET_NULL, related_name='alerts')
    confidence  = models.PositiveSmallIntegerField('AI ishonchlilik %', default=70)
    detected_at = models.DateField('Aniqlangan sana')
    is_resolved = models.BooleanField('Yopilgan', default=False)
    resolved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                      on_delete=models.SET_NULL, related_name='resolved_alerts',
                                      verbose_name='Ko\'rib chiqqan')
    resolved_at = models.DateTimeField('Ko\'rib chiqilgan vaqt', null=True, blank=True)
    resolution_note = models.TextField('Nazoratchi xulosasi', blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-detected_at']
        verbose_name = 'AI ogohlantirish'
        verbose_name_plural = 'AI ogohlantirishlar'

    def __str__(self):
        return f'[{self.level}] {self.get_type_display()}'
