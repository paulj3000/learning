"""Static guards for the manually dispatched native DEV provisioning bootstrap."""

from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def test_bootstrap_requires_an_owner_reviewed_policy():
    source = (ROOT / "infra/bootstrap/github-dev-provisioning.yaml").read_text()
    template = yaml.compose(source)
    assert template is not None
    assert "repo:paulj3000/learning:environment:dev-provisioning" in source
    assert "token.actions.githubusercontent.com:aud: sts.amazonaws.com" in source
    assert "PermissionsBoundary: !Ref ProvisioningPolicyArn" in source
    assert "AdministratorAccess" not in source
    assert "MaxSessionDuration: 10800" in source
    assert "DeletionPolicy: Retain" in source


def test_prepare_is_manual_main_only_and_owner_confirmed():
    source = (ROOT / ".github/workflows/prepare-dev-environment.yml").read_text()
    workflow = yaml.safe_load(source)
    trigger = workflow[True]
    assert set(trigger) == {"workflow_dispatch"}
    inputs = trigger["workflow_dispatch"]["inputs"]
    assert inputs["operation"]["default"] == "plan"
    assert inputs["confirm_apply"]["default"] is False
    job = workflow["jobs"]["prepare"]
    assert job["if"] == "github.ref == 'refs/heads/main'"
    assert job["environment"] == "dev-provisioning"
    assert job["env"]["LAI_ALLOW_DB_REPLACEMENT"] == "false"
    assert job["env"]["LAI_ALLOW_LEGACY_DEV_STACK"] == "false"
    assert ' "$CONFIRM_APPLY" != true' in source
    assert "allowed-account-ids:" in source
    assert "scripts/aws/install-debug.sh" in source
    assert "scripts/aws/deploy-debug.sh --plan" in source
    assert "--remote-acceptance" in source
