"""The shared authentication rate limiter (OD-10; closes risks R2 and R3 of ADR-075).

Fixed-window counters in PostgreSQL (`AuthRateLimit`), so a limit holds across every Django
process and instance, not per worker. Used for:

- the child sign-in failure lockout (per login name) and the per-address attempt limit
  (`apps.users.child_auth.sign_in_with_password`);
- the DRF throttles of the child-auth and parent management routes (`CentralRateThrottle`).

Keys are HMAC-SHA256 digests of a purpose and a value (`limit_key`), so the table never holds a
login name, client address, parent or child id. Rows are purged by `manage.py
child_sign_in_maintenance` once their window is over.
"""

from __future__ import annotations

import hashlib
import hmac
from dataclasses import dataclass
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.throttling import SimpleRateThrottle

from .models import AuthRateLimit


def limit_key(purpose: str, value: str) -> str:
    """The stored key for `value` under `purpose`: an HMAC, never the value."""
    key = settings.SECRET_KEY.encode()
    message = f"lai-auth-limit:{purpose}:{value}".encode()
    return hmac.new(key, message, hashlib.sha256).hexdigest()


@dataclass(frozen=True)
class Window:
    count: int
    retry_after: int  # whole seconds until the window ends


def _remaining(row: AuthRateLimit, window: timedelta, now) -> int:
    seconds = (row.window_started_at + window - now).total_seconds()
    return max(1, int(seconds) + (0 if seconds == int(seconds) else 1))


def hit(key: str, *, window_seconds: int, now=None) -> Window:
    """Count one event against `key` and return the window's count (this event included)."""
    now = now or timezone.now()
    window = timedelta(seconds=window_seconds)
    with transaction.atomic():
        row = AuthRateLimit.objects.select_for_update().filter(key=key).first()
        if row is None:
            try:
                with transaction.atomic():
                    row = AuthRateLimit.objects.create(key=key, window_started_at=now, count=1)
                return Window(1, _remaining(row, window, now))
            except IntegrityError:  # another process created it first
                row = AuthRateLimit.objects.select_for_update().get(key=key)
        if row.window_started_at + window <= now:
            row.window_started_at, row.count = now, 1
        else:
            row.count += 1
        row.save(update_fields=["window_started_at", "count"])
        return Window(row.count, _remaining(row, window, now))


def current(key: str, *, window_seconds: int, now=None) -> Window:
    """The count in the current window without counting anything (0 when the window is over)."""
    now = now or timezone.now()
    window = timedelta(seconds=window_seconds)
    row = AuthRateLimit.objects.filter(key=key).first()
    if row is None or row.window_started_at + window <= now:
        return Window(0, 0)
    return Window(row.count, _remaining(row, window, now))


def release(key: str) -> None:
    """Give back one event counted by `hit` (an attempt that never reached a verdict)."""
    AuthRateLimit.objects.filter(key=key, count__gt=0).update(count=F("count") - 1)


def clear(key: str) -> None:
    AuthRateLimit.objects.filter(key=key).delete()


def purge_expired(*, older_than_seconds: int, now=None) -> int:
    """Delete counters whose window started more than `older_than_seconds` ago."""
    now = now or timezone.now()
    cutoff = now - timedelta(seconds=older_than_seconds)
    deleted, _ = AuthRateLimit.objects.filter(window_started_at__lt=cutoff).delete()
    return deleted


class CentralRateThrottle(SimpleRateThrottle):
    """A DRF throttle whose counts live in `AuthRateLimit`, shared by every process.

    Subclasses set `scope` (the rate comes from `DEFAULT_THROTTLE_RATES`) and `get_cache_key`.
    """

    def allow_request(self, request, view):
        if self.rate is None:
            return True
        self.key = self.get_cache_key(request, view)
        if self.key is None:
            return True
        result = hit(limit_key(f"throttle:{self.scope}", self.key), window_seconds=self.duration)
        self._retry_after = result.retry_after
        return result.count <= self.num_requests

    def wait(self):
        return getattr(self, "_retry_after", None)


class CentralAnonRateThrottle(CentralRateThrottle):
    """Per client address (DRF's `get_ident`, which honours `NUM_PROXIES`)."""

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class CentralUserRateThrottle(CentralRateThrottle):
    """Per signed-in parent, or per client address when nobody is signed in."""

    def get_cache_key(self, request, view):
        user = getattr(request, "user", None)
        if user is not None and user.is_authenticated:
            ident = f"user:{user.pk}"
        else:
            ident = f"ip:{self.get_ident(request)}"
        return self.cache_format % {"scope": self.scope, "ident": ident}
