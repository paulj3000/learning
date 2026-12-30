"""The Rig Registry (CAE-02; docs/cae/CAE-CONTRACTS.md section 3, ADR-097).

A `Rig` is an identity (a skeleton family); a `RigVersion` is one immutable definition of it.
Models hold references and specs only: files, versions and licences stay in the Asset Library,
publication in CAPE. No child data lives here.
"""

from contextlib import contextmanager
from contextvars import ContextVar

from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.db.models.signals import m2m_changed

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


class AppendOnlyViolation(ValueError):
    """A status event was changed or deleted; the audit trail is append-only."""


class StatusWriteRefused(ValueError):
    """A `status` change did not come from `characters.publishing` (the only writer)."""


class ContentFrozen(ValueError):
    """An approved or published row's content was changed. Roll it back and re-review it."""


#: Rows in these states are what reviewers approved and children may receive: content is frozen.
FROZEN_CONTENT = ("APPROVED", "PUBLISHED")

_STATUS_WRITER: ContextVar[bool] = ContextVar("cae_status_writer", default=False)


@contextmanager
def status_change_allowed():
    """Only `characters.publishing` (and test fixtures that build a state) enter this."""
    token = _STATUS_WRITER.set(True)
    try:
        yield
    finally:
        _STATUS_WRITER.reset(token)


class GuardedQuerySet(models.QuerySet):
    def update(self, **kwargs):
        if "status" in kwargs and not _STATUS_WRITER.get():
            raise StatusWriteRefused("status is written only by characters.publishing")
        touched = set(kwargs) & set(self.model.CONTENT_FIELDS)
        if touched and self.filter(status__in=FROZEN_CONTENT).exists():
            raise ContentFrozen("approved or published content is frozen")
        return super().update(**kwargs)

    def bulk_update(self, objs, fields, *args, **kwargs):
        if "status" in fields and not _STATUS_WRITER.get():
            raise StatusWriteRefused("status is written only by characters.publishing")
        if set(fields) & set(self.model.CONTENT_FIELDS) and any(
            o.status in FROZEN_CONTENT for o in objs
        ):
            raise ContentFrozen("approved or published content is frozen")
        return super().bulk_update(objs, fields, *args, **kwargs)

    def bulk_create(self, objs, *args, **kwargs):
        if any(o.status != "DRAFT" for o in objs) and not _STATUS_WRITER.get():
            raise StatusWriteRefused("a row is created as a draft")
        return super().bulk_create(objs, *args, **kwargs)

    def delete(self):
        if self.exclude(status="DRAFT").exists():
            raise ContentFrozen("only a draft can be deleted; archive to withdraw")
        return super().delete()


class GuardedStatus(models.Model):
    """Status and content guards for appearances, parts and outfits (LAI-14 review).

    `status` changes only inside `status_change_allowed()`; a new row is a draft; the content
    fields in `CONTENT_FIELDS` (and the many-to-many sets, via signals below) cannot change while
    the stored row is APPROVED or PUBLISHED. The way to edit is publishing's rollback and reopen.
    """

    CONTENT_FIELDS: tuple[str, ...] = ()
    M2M_FIELDS: tuple[str, ...] = ()

    objects = GuardedQuerySet.as_manager()

    class Meta:
        abstract = True

    @property
    def is_frozen(self) -> bool:
        """True when the STORED row is approved or published (content cannot change)."""
        if not self.pk:
            return False
        stored = type(self).objects.filter(pk=self.pk).values_list("status", flat=True).first()
        return stored in FROZEN_CONTENT

    def change_members(self, name: str, *, add=(), remove=(), clear: bool = False) -> None:
        """Edit a many-to-many set (`M2M_FIELDS`) with a typed refusal, before any query runs.

        The `m2m_changed` guard below is the backstop, but Django's `add()` has no savepoint, so
        raising inside it poisons the surrounding transaction (a 500, not a typed 400). Admin and
        API code therefore call this helper: it raises `ContentFrozen` first, cleanly.
        """
        if name not in self.M2M_FIELDS:
            raise ValueError(f"{name} is not a guarded set")
        if self.is_frozen:
            raise ContentFrozen("approved or published content is frozen")
        manager = getattr(self, name)
        if clear:
            manager.clear()
        if remove:
            manager.remove(*remove)
        if add:
            manager.add(*add)

    def delete(self, *args, **kwargs):
        if self.status != "DRAFT" or self.is_frozen:
            raise ContentFrozen("only a draft can be deleted; archive to withdraw")
        return super().delete(*args, **kwargs)

    def content_snapshot(self) -> dict:
        snap = {
            f: getattr(self, f"{f}_id", None) if f in self._fk_names() else getattr(self, f)
            for f in self.CONTENT_FIELDS
        }
        if self.pk:
            for name in self.M2M_FIELDS:
                snap[name] = sorted(getattr(self, name).values_list("pk", flat=True))
        return snap

    @classmethod
    def _fk_names(cls) -> set[str]:
        return {f.name for f in cls._meta.fields if f.is_relation}

    def content_hash(self) -> str:
        return rigs.content_hash(self.content_snapshot())

    def save(self, *args, **kwargs):
        with transaction.atomic():
            stored = (
                type(self).objects.select_for_update().filter(pk=self.pk).first()
                if self.pk
                else None
            )
            if stored is None:
                if self.status != "DRAFT" and not _STATUS_WRITER.get():
                    raise StatusWriteRefused("a row is created as a draft")
            else:
                if stored.status != self.status and not _STATUS_WRITER.get():
                    raise StatusWriteRefused("status is written only by characters.publishing")
                if stored.status in FROZEN_CONTENT and any(
                    getattr(stored, f) != getattr(self, f) for f in self.CONTENT_FIELDS
                ):
                    raise ContentFrozen("approved or published content is frozen")
            super().save(*args, **kwargs)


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


class AppearanceDefinition(GuardedStatus):
    """How a character looks: a whole pre-authored model, or a base plus parts."""

    CONTENT_FIELDS = (
        "key",
        "display_name",
        "kind",
        "rig_version",
        "base_asset",
        "allowed_slots",
        "default_parts",
        "season",
    )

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


class AppearancePart(GuardedStatus):
    """One swappable piece: a skin, a hat, shoes, a colour. Files stay in the Asset Library."""

    CONTENT_FIELDS = (
        "key",
        "display_name",
        "slot",
        "kind",
        "asset",
        "asset_version",
        "socket",
        "colour",
        "licence_ref",
        "unlock",
        "season",
    )
    M2M_FIELDS = ("rig_versions",)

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


class Outfit(GuardedStatus):
    CONTENT_FIELDS = ("key", "display_name", "season")
    M2M_FIELDS = ("parts",)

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


class AvatarChangeActor(models.TextChoices):
    PARENT = "PARENT", "Parent"
    CHILD = "CHILD", "Child"


class AvatarChangeAction(models.TextChoices):
    SELECT = "SELECT", "Look chosen"
    RESET = "RESET", "Look reset to default"
    SWITCH_ON = "SWITCH_ON", "Child may change the look: on"
    SWITCH_OFF = "SWITCH_OFF", "Child may change the look: off"


class AvatarChangeEvent(ChildOwnedModel):
    """Who changed a child's avatar look or the customisation switch, and when (ADR-097).

    Holds only the actor kind, the action and the time: no part keys, no child text. Written by
    `characters.selection` and `characters.customization`; never updated (a saved row refuses a
    second save). Deleted with the child.
    """

    actor = models.CharField(max_length=8, choices=AvatarChangeActor.choices)
    action = models.CharField(max_length=12, choices=AvatarChangeAction.choices)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["at", "pk"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise AppendOnlyViolation("An avatar change event is append-only.")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return "avatar change"


class AppendOnlyQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise AppendOnlyViolation("A status event is append-only.")

    def bulk_update(self, *args, **kwargs):
        raise AppendOnlyViolation("A status event is append-only.")

    def delete(self):
        raise AppendOnlyViolation("A status event is append-only.")


class CaeStatusEvent(models.Model):
    """Append-only audit trail of status moves: who, from, to, and the content hash (LAI-14).

    Written only by `characters.publishing`. Never updated or deleted, so "what was published
    when, by whom" survives a rollback. Holds no child data; the actor is a staff account.
    """

    stable_id = models.CharField(max_length=200, db_index=True)
    from_status = models.CharField(max_length=12)
    to_status = models.CharField(max_length=12)
    actor = models.ForeignKey(
        "users.ParentAccount", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    content_hash = models.CharField(max_length=64, blank=True)
    at = models.DateTimeField(auto_now_add=True)

    objects = AppendOnlyQuerySet.as_manager()

    class Meta:
        ordering = ["at", "pk"]

    def save(self, *args, **kwargs):
        if self.pk:
            raise AppendOnlyViolation("A status event is append-only.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise AppendOnlyViolation("A status event is append-only.")


def _frozen_member(instance, pk_set, reverse: bool, model) -> bool:
    if not reverse:
        return instance.status in FROZEN_CONTENT
    return model.objects.filter(pk__in=pk_set or [], status__in=FROZEN_CONTENT).exists()


def _guard_m2m(sender, instance, action, reverse, model, pk_set, **kwargs):
    """Adding or removing a rig version or outfit part on frozen content is refused."""
    if action not in ("pre_add", "pre_remove", "pre_clear"):
        return
    owner = AppearancePart if sender is AppearancePart.rig_versions.through else Outfit
    if reverse:
        if action == "pre_clear":
            members = owner.objects.filter(
                pk__in=sender.objects.filter(**{_fk_to(sender, instance): instance.pk}).values_list(
                    _fk_from(sender, owner), flat=True
                )
            )
            frozen = members.filter(status__in=FROZEN_CONTENT).exists()
        else:
            frozen = _frozen_member(instance, pk_set, True, owner)
    else:
        frozen = _frozen_member(instance, pk_set, False, owner)
    if frozen:
        raise ContentFrozen("approved or published content is frozen")


def _fk_to(through, instance) -> str:
    return next(
        f.name for f in through._meta.fields if f.is_relation and f.related_model is type(instance)
    )


def _fk_from(through, owner) -> str:
    return next(
        f.name + "_id" for f in through._meta.fields if f.is_relation and f.related_model is owner
    )


m2m_changed.connect(_guard_m2m, sender=AppearancePart.rig_versions.through)
m2m_changed.connect(_guard_m2m, sender=Outfit.parts.through)
