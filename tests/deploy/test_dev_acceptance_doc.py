"""docs/infrastructure/dev-acceptance.md (LAI-1002/1004) stays true to the native dev code.

The runbook names the dev stacks, the SSM settings the owner reads back and the install-time
acceptance checks it relies on. These tests fail when the code changes and the runbook does not,
so the owner never runs an acceptance against a stale list. Static reads only: no AWS, no network.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT / "docs/infrastructure/dev-acceptance.md"
PLATFORM = ROOT / "infra/lib/devPlatformStack.ts"
APP = ROOT / "infra/bin/app.ts"
DEPLOY_DEBUG = ROOT / "scripts/aws/deploy-debug.sh"
INSTALL_DEBUG = ROOT / "scripts/aws/install-debug.sh"
VERIFY_DEV = ROOT / "scripts/aws/verify-dev.sh"

NATIVE_STACKS = [
    "LaiDevArtifacts-dev",
    "LaiAssetStorage-dev",
    "LaiChildPhotos-dev",
    "LaiDevPlatform-dev",
    "LaiAiGuardrail-dev",
    "LaiFrontend-dev",
]


def doc() -> str:
    return DOC.read_text(encoding="utf-8")


def section(text: str, heading: str) -> str:
    match = re.search(rf"^## {re.escape(heading)}\n(.*?)(?=^## |\Z)", text, re.S | re.M)
    assert match, f"section '## {heading}' missing from {DOC.name}"
    return match.group(1)


def platform_settings() -> list[str]:
    source = PLATFORM.read_text(encoding="utf-8")
    block = re.search(r"const settings: Record<string, string> = \{\n(.*?)\n\s*\};", source, re.S)
    assert block, "the settings record moved in devPlatformStack.ts; update this test"
    return re.findall(r"^\s*([A-Z][A-Z0-9_]+):", block.group(1), re.M)


def test_stack_list_matches_deploy_order():
    listed = re.findall(
        r"^\d+\. `([A-Za-z-]+)`", section(doc(), "2. The dev stacks (ADR-055)"), re.M
    )
    assert listed == NATIVE_STACKS
    header = DEPLOY_DEBUG.read_text(encoding="utf-8").split("set -", 1)[0]
    positions = [header.find(name) for name in NATIVE_STACKS]
    assert all(p >= 0 for p in positions), "deploy-debug.sh no longer names every dev stack"
    assert positions == sorted(positions), "deploy-debug.sh changed the dev stack order"


def test_stacks_are_synthesized_for_dev():
    source = APP.read_text(encoding="utf-8")
    for prefix in (
        "LaiDevArtifacts",
        "LaiAssetStorage",
        "LaiChildPhotos",
        "LaiAiGuardrail",
        "LaiFrontend",
    ):
        assert f"`{prefix}-${{envName}}`" in source, prefix
    assert "DEV_PLATFORM_STACK" in source


def test_ssm_names_match_the_platform_stack():
    expected = platform_settings()
    assert len(expected) >= 15, expected
    r2 = section(doc(), "4. Acceptance reads (owner, read-only)")
    stack_part = r2.split("Written by `LaiDevPlatform-dev`:", 1)[1].split(
        "Written by `install-debug.sh`", 1
    )[0]
    listed = re.findall(r"^- `([A-Z0-9_]+)`$", stack_part, re.M)
    assert listed == expected


def test_install_written_settings_exist_in_the_installer():
    installer = INSTALL_DEBUG.read_text(encoding="utf-8")
    for name in ("DJANGO_SECRET_KEY", "WEB_CONCURRENCY"):
        assert name in installer, name
        assert f"`{name}`" in doc()


def test_install_acceptance_checks_still_exist():
    installer = INSTALL_DEBUG.read_text(encoding="utf-8")
    acceptance = installer.split('step "11. acceptance checks"', 1)
    assert len(acceptance) == 2, "install-debug.sh step 11 moved; update the runbook"
    body = acceptance[1]
    for label in (
        'check "CloudFront"',
        'check "SPA route"',
        'check "API through the site"',
        "PubliclyAccessible",
    ):
        assert label in body, label
    assert "anonymous GET" in body and "403" in body


def test_verify_dev_scope_statement_is_still_true():
    """The runbook says verify-dev.sh targets the Docker stack; update it if that changes."""
    assert 'ec2_stack="LaiDjangoEc2-$env_name"' in VERIFY_DEV.read_text(encoding="utf-8")
    assert "`scripts/aws/verify-dev.sh` does **not** apply to the native environment" in doc()


def test_runbook_never_suggests_decryption_or_writes():
    text = doc()
    commands = re.findall(r"`(aws [^`]+)`", text)
    assert commands, "the runbook lists its read-only aws commands"
    for command in commands:
        assert "--with-decryption" not in command, command
        operation = command.split()[2]
        assert re.match(r"(describe|get|list|head)-", operation), command


def test_runbook_does_not_claim_acceptance():
    text = doc()
    assert "**Status: ready for the owner to run. Not accepted.**" in text
    evidence = section(text, "5. Evidence (owner pastes, an agent judges)")
    rows = [line for line in evidence.splitlines() if line.startswith("| ") and "---" not in line]
    assert rows[1:] == ["| | | | | | |"], "evidence rows are added by the owner's runs only"
