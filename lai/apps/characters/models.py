"""The Rig Registry (CAE-02; docs/cae/CAE-CONTRACTS.md section 3, ADR-097).

A `Rig` is an identity (a skeleton family); a `RigVersion` is one immutable definition of it.
Models hold references and specs only: files, versions and licences stay in the Asset Library,
publication in CAPE. No child data lives here.
"""

from django.core.exceptions import ValidationError
from django.db import models, transaction

from . import rigs
from .vocabulary import RigKind, RigStatus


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
