from django.conf import settings


def test_cae_is_off_by_default():
    assert settings.LAI_CAE_ENABLED is False
