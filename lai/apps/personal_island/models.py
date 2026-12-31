"""My Living Island definitions (MLI-02). Staff-authored content only: no child data here.

The one child-owned model (the cosmetic selection) arrives with MLI-03. Eligibility is derived at
read time from existing records, never stored (contract section 3).
"""

from django.db import models

from apps.core.models import ChildOwnedModel

from . import slots


class Status(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    PUBLISHED = "PUBLISHED", "Published"
    RETIRED = "RETIRED", "Retired"


class ContentFrozen(ValueError):
    """A published or retired row's content changes only by retiring it and adding a new one."""


class IslandTemplate(models.Model):
    """The one shared authored base island, versioned. Not a per-child copy."""

    template_id = models.SlugField(max_length=60, default=slots.TEMPLATE_ID)
    template_version = models.PositiveIntegerField(default=1)
    scene_region_id = models.SlugField(max_length=60, default=slots.SCENE_REGION_ID)
    spawn_id = models.SlugField(max_length=60, default=slots.SPAWN_ID)
    exit_id = models.SlugField(max_length=60, default=slots.EXIT_ID)
    slot_ids = models.JSONField(default=list)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["template_id", "-template_version"]
        permissions = [
            ("publish_island_content", "Can publish and retire island templates and definitions")
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["template_id", "template_version"], name="island_template_version_once"
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=Status.values), name="island_template_status"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.template_id} v{self.template_version} ({self.status})"


class IslandImprovementDefinition(models.Model):
    """One approved variant of one fixed landmark slot."""

    slot_id = models.CharField(max_length=40)
    variant_key = models.CharField(max_length=60)
    definition_id = models.CharField(max_length=101, unique=True, editable=False)
    asset = models.ForeignKey(
        "catalog.ContentAsset",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        help_text="A published, licence-confirmed asset. Empty only with a pending reason.",
    )
    pending_reason = models.CharField(
        max_length=30,
        blank=True,
        help_text="Named placeholder until a real asset exists. No stand-in model is ever used.",
    )
    is_default = models.BooleanField(default=False)
    #: A list of conditions, all required: {"kind": "world_change", "locationSlug", "changeKey"}
    #: or {"kind": "quest_completed", "questSlug"}. Empty means definition-only (never eligible).
    eligibility = models.JSONField(default=list, blank=True)
    retirement_fallback = models.CharField(
        max_length=60, blank=True, help_text="A published variant of the same slot."
    )
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["slot_id", "variant_key"]
        permissions = [
            ("publish_island_content", "Can publish and retire island templates and definitions")
        ]
        constraints = [
            # One published default per slot, enforced by the database, not only the validator.
            models.UniqueConstraint(
                fields=["slot_id"],
                condition=models.Q(is_default=True, status="PUBLISHED"),
                name="island_definition_one_published_default",
            ),
            models.UniqueConstraint(
                fields=["slot_id", "variant_key"], name="island_definition_variant_once"
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=Status.values), name="island_definition_status"
            ),
            # Exactly one of: a real asset, or a named pending reference.
            models.CheckConstraint(
                condition=(
                    models.Q(asset__isnull=False, pending_reason="")
                    | models.Q(asset__isnull=True, pending_reason__gt="")
                ),
                name="island_definition_asset_or_pending",
            ),
        ]

    #: Content that cannot change once the row is published or retired (edit = retire, add new).
    CONTENT_FIELDS = (
        "slot_id",
        "variant_key",
        "asset_id",
        "pending_reason",
        "is_default",
        "eligibility",
        "retirement_fallback",
    )

    def save(self, *args, **kwargs):
        self.definition_id = slots.definition_id(self.slot_id, self.variant_key)
        if self.pk:
            stored = type(self).objects.filter(pk=self.pk).first()
            if stored is not None and stored.status != Status.DRAFT:
                if any(getattr(stored, f) != getattr(self, f) for f in self.CONTENT_FIELDS):
                    raise ContentFrozen("published content cannot be edited; retire it instead")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.definition_id} ({self.status})"


class ChildIslandSelection(ChildOwnedModel):
    """The one thing about a child's island that cannot be derived: the look they confirmed.

    A row means the child confirmed a variant for a slot; `revision` is 1 on the first choice and
    moves once per accepted change. Whether the slot is eligible is never stored (it is derived on
    every read), and a reset sets the default variant and keeps the row. Deleted with the child.
    """

    slot_id = models.CharField(max_length=40)
    variant_key = models.CharField(max_length=60)
    revision = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["child", "slot_id"], name="island_selection_one_per_slot"
            )
        ]

    def __str__(self) -> str:
        return f"island selection {self.slot_id}"


class ChildIslandSettings(ChildOwnedModel):
    """The parent's switch for whether the child's own session may change island looks (D15).

    Read from the database at write time, never from the session or the snapshot, so turning it
    off blocks an already signed-in child on the next request. Off by default. Deleted with the
    child.
    """

    child_may_change = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["child"], name="island_settings_one_per_child")
        ]

    def __str__(self) -> str:
        return "island settings"


class ChildIslandSettingsAudit(ChildOwnedModel):
    """Who changed the switch, from what to what, and when. No free text. Deleted with the child."""

    old_value = models.BooleanField()
    new_value = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return "island settings change"
