"""The Rig Registry (CAE-02; docs/cae/CAE-CONTRACTS.md section 3, ADR-097).

A `Rig` is an identity (a skeleton family); a `RigVersion` is one immutable definition of it.
Models hold references and specs only: files, versions and licences stay in the Asset Library,
publication in CAPE. No child data lives here.
"""

from django.core.exceptions import ValidationError
from django.db import models, transaction

from apps.core.models import ChildOwnedModel

from . import appearance, rigs
from .vocabulary import (
    SLOTS,
    STATUS_VALUES,
    AppearanceKind,
    PartKind,
    RigKind,
    RigStatus,
)

FROZEN = (RigStatus.APPROVED, RigStatus.ARCHIVED)


class ImmutableRigVersion(ValueError):
    """An approved rig version was changed or deleted. A fix is a new version."""


class Rig(models.Model):
    key = models.SlugField(max_length=60, unique=True, help_text="Stable, e.g. lai-humanoid.")
    display_name = models.CharField(max_length=80)
    kind = models.CharField(max_length=10, choices=RigKind.choices, default=RigKind.HUMANOID)
    notes = models.CharField(max_length=500, blank=True, help_text="Staff-only.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["key"]

    def __str__(self) -> str:
        return self.key


class RigVersion(models.Model):
    rig = models.ForeignKey(Rig, on_delete=models.PROTECT, related_name="versions")
    version = models.PositiveIntegerField()
    spec = models.JSONField(default=dict, help_text="The rig spec (LAI-Humanoid-v1 shape).")
    status = models.CharField(max_length=10, choices=RigStatus.choices, default=RigStatus.DRAFT)
    content_hash = models.CharField(max_length=64, blank=True, editable=False)
    validation_report = models.JSONField(default=list, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["rig__key", "-version"]
        constraints = [
            models.UniqueConstraint(fields=["rig", "version"], name="characters_rigversion_unique"),
            models.CheckConstraint(
                condition=models.Q(status__in=RigStatus.values), name="characters_rigversion_status"
            ),
            models.CheckConstraint(
                condition=~models.Q(status=RigStatus.APPROVED) | ~models.Q(content_hash=""),
                name="characters_rigversion_approved_has_hash",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.rig.key} v{self.version}"

    def clean(self):
        if self.status == RigStatus.DRAFT:
            return
        issues = rigs.validate_spec(self.spec, self.rig.kind)
        if rigs.has_errors(issues):
            raise ValidationError([issue["code"] for issue in issues])

    def hash_matches(self) -> bool:
        """Whether the stored spec still has the hash recorded when it was approved."""
        return bool(self.content_hash) and rigs.content_hash(self.spec) == self.content_hash

    def approve(self) -> None:
        """Validate, record the report and hash, and make this version immutable."""
        if self.status != RigStatus.DRAFT:
            raise ValidationError("Only a draft version can be approved.")
        issues = rigs.validate_spec(self.spec, self.rig.kind)
        self.validation_report = issues
        if rigs.has_errors(issues):
            raise ValidationError(
                [issue["code"] for issue in issues if issue["severity"] == "error"]
            )
        self.content_hash = rigs.content_hash(self.spec)
        self.status = RigStatus.APPROVED
        self.save()

    def save(self, *args, **kwargs):
        """The only doors: create as a draft, edit a draft, `approve()`, archive an approved one.

        APPROVED and ARCHIVED are frozen (spec, hash, report, rig, version): ARCHIVED is terminal
        and never returns to APPROVED. A direct write with `QuerySet.update()` bypasses this;
        `hash_matches()` is the detector, and every reader that serves a rig (selection resolver,
        CAPE publish) must call it and refuse a mismatch.
        """
        with transaction.atomic():
            stored = (
                RigVersion.objects.select_for_update().filter(pk=self.pk).first()
                if self.pk
                else None
            )
            if stored is None:
                if self.status != RigStatus.DRAFT:
                    raise ImmutableRigVersion("A rig version is created as a draft; use approve().")
            elif stored.status in FROZEN:
                same = (
                    stored.rig_id == self.rig_id
                    and stored.version == self.version
                    and stored.spec == self.spec
                    and stored.content_hash == self.content_hash
                    and stored.validation_report == self.validation_report
                )
                allowed = {
                    RigStatus.APPROVED: (RigStatus.APPROVED, RigStatus.ARCHIVED),
                    RigStatus.ARCHIVED: (RigStatus.ARCHIVED,),
                }[stored.status]
                if not same or self.status not in allowed:
                    raise ImmutableRigVersion("An approved or archived rig version is frozen.")
            elif self.status == RigStatus.APPROVED:
                # Never trust the caller's report or hash: recompute both from the spec.
                issues = rigs.validate_spec(self.spec, self.rig.kind)
                if rigs.has_errors(issues):
                    raise ImmutableRigVersion("An invalid rig spec cannot be approved.")
                self.validation_report = issues
                self.content_hash = rigs.content_hash(self.spec)
            super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        if self.status in FROZEN:
            raise ImmutableRigVersion("An approved or archived rig version cannot be deleted.")
        return super().delete(*args, **kwargs)


def free_unlock() -> dict:
    return {"type": "FREE"}


class AppearanceDefinition(models.Model):
    """How a character looks: a whole pre-authored model, or a base plus parts."""

    key = models.SlugField(max_length=80, unique=True)
    display_name = models.CharField(max_length=80)
    kind = models.CharField(max_length=10, choices=AppearanceKind.choices)
    rig_version = models.ForeignKey(
        RigVersion, on_delete=models.PROTECT, null=True, blank=True, related_name="appearances"
    )
    base_asset = models.ForeignKey(
        "catalog.ContentAsset",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        help_text="The base mesh (COMPOSED) or the whole model (WHOLE).",
    )
    allowed_slots = models.JSONField(default=list, blank=True)
    default_parts = models.JSONField(default=dict, blank=True, help_text="{slot: part key}")
    season = models.CharField(max_length=30, blank=True)
    status = models.CharField(max_length=12, default="DRAFT")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["key"]
        permissions = [
            (
                "publish_cae_content",
                "Can approve, publish, withdraw and archive appearances, parts, outfits and rigs",
            )
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=STATUS_VALUES), name="characters_appearance_status"
            ),
            models.CheckConstraint(
                condition=~models.Q(kind="COMPOSED") | models.Q(rig_version__isnull=False),
                name="characters_composed_has_rig",
            ),
        ]

    def __str__(self) -> str:
        return self.key

    def problems(self) -> list[dict]:
        out = appearance.validate_default_parts(self.default_parts, self.allowed_slots)
        if self.kind == AppearanceKind.COMPOSED and self.base_asset_id is None:
            out.append(rigs._issue("base_asset_missing"))
        if self.rig_version_id and self.rig_version.status != RigStatus.APPROVED:
            out.append(rigs._issue("rig_not_approved"))
        return out


class AppearancePart(models.Model):
    """One swappable piece: a skin, a hat, shoes, a colour. Files stay in the Asset Library."""

    key = models.SlugField(max_length=80, unique=True)
    display_name = models.CharField(max_length=80)
    slot = models.CharField(max_length=12, choices=[(s, s) for s in SLOTS])
    kind = models.CharField(max_length=8, choices=PartKind.choices)
    asset = models.ForeignKey(
        "catalog.ContentAsset", on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    asset_version = models.ForeignKey(
        "assets.AssetVersion",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        help_text="Optional pin. Empty: the asset's current published version.",
    )
    rig_versions = models.ManyToManyField(RigVersion, related_name="parts", blank=True)
    socket = models.CharField(max_length=12, blank=True)
    colour = models.CharField(max_length=9, blank=True, help_text="#rrggbb, for COLOUR parts.")
    licence_ref = models.CharField(max_length=200, blank=True, help_text="Licence note or id.")
    unlock = models.JSONField(default=free_unlock)
    season = models.CharField(max_length=30, blank=True)
    status = models.CharField(max_length=12, default="DRAFT")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["slot", "key"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=STATUS_VALUES), name="characters_part_status"
            ),
        ]

    def __str__(self) -> str:
        return self.key

    def problems(self) -> list[dict]:
        rig_count = self.rig_versions.count() if self.pk else 0
        out = appearance.validate_part(
            slot=self.slot,
            kind=self.kind,
            has_asset=self.asset_id is not None,
            socket=self.socket,
            rig_count=rig_count,
        )
        return out + appearance.validate_unlock(self.unlock)

    def fits(self, rig_version_id: int) -> bool:
        return self.rig_versions.filter(pk=rig_version_id, status=RigStatus.APPROVED).exists()


class Outfit(models.Model):
    key = models.SlugField(max_length=80, unique=True)
    display_name = models.CharField(max_length=80)
    parts = models.ManyToManyField(AppearancePart, related_name="outfits", blank=True)
    season = models.CharField(max_length=30, blank=True)
    status = models.CharField(max_length=12, default="DRAFT")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["key"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=STATUS_VALUES), name="characters_outfit_status"
            ),
        ]

    def __str__(self) -> str:
        return self.key

    def problems(self) -> list[dict]:
        return appearance.validate_outfit(list(self.parts.values_list("slot", flat=True)))


class ChildAvatarSelection(ChildOwnedModel):
    """A child's chosen look: one part key per slot. Cosmetic only (contract section 8).

    Never read by scoring, progression, difficulty or movement. Derives from `ChildOwnedModel`,
    so it is deleted with the child and is only reached through `for_child`.
    """

    parts = models.JSONField(default=dict, blank=True, help_text="{slot: part key}")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["child"], name="characters_selection_one_per_child"),
        ]

    def __str__(self) -> str:
        return "avatar selection"
