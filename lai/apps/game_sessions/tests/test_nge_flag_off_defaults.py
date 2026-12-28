"""NGE flag-off defaults: every next-generation engine flag is off unless someone turns it on.

The engines ship dark (contract nge.v0 section 6). Nothing else pinned the defaults: flipping
`LAI_WSE_ENABLED` to True in `base.py` left every other test green. These tests read the defaults
with no setting override and no environment variable.
"""

import runpy
from pathlib import Path

import pytest
from django.conf import settings

from apps.education import ale
from apps.game_sessions import wse
from apps.quests.dad import flags as dad_flags
from apps.regions import mechanics

BASE = Path(settings.BASE_DIR) / "config" / "settings" / "base.py"
FLAGS = (
    "LAI_WSE_ENABLED",
    "LAI_ALE_ENABLED",
    "LAI_EML_ENABLED",
    "LAI_DAD_ENABLED",
    "LAI_DAD_AI_SELECTION_ENABLED",
)


@pytest.fixture
def no_flag_env(monkeypatch):
    for name in FLAGS:
        monkeypatch.delenv(name, raising=False)


def test_base_settings_default_wse_off(no_flag_env):
    """`base.py`, evaluated with no environment variable, defines LAI_WSE_ENABLED as False."""
    values = runpy.run_path(str(BASE))
    assert values["LAI_WSE_ENABLED"] is False


def test_base_settings_define_no_other_nge_flag_on(no_flag_env):
    """The other engine flags are either undefined in base.py or False there."""
    values = runpy.run_path(str(BASE))
    for name in FLAGS:
        assert not values.get(name, False), name


def test_helpers_read_off_with_no_setting_and_no_env(no_flag_env, settings):
    """Through their own helpers, with the setting absent, each flag reads False."""
    for name in FLAGS:
        if hasattr(settings, name):
            delattr(settings, name)
    for name in FLAGS[1:]:
        assert not hasattr(settings, name), name
    assert ale.enabled() is False
    assert mechanics.enabled() is False
    assert dad_flags.dad_enabled() is False
    assert dad_flags.ai_selection_enabled() is False


def test_wse_helper_reads_off_with_no_setting(no_flag_env, settings):
    if hasattr(settings, "LAI_WSE_ENABLED"):
        del settings.LAI_WSE_ENABLED
    assert wse.enabled() is False


def test_test_settings_do_not_turn_wse_on():
    """The live settings the suite runs under have the flag off too."""
    assert settings.LAI_WSE_ENABLED is False
