"""scripts/aws/deploy-debug.sh, run for real against fake aws/npm (dev_fakes); no AWS."""

import json
import shutil
import subprocess

import pytest
from dev_fakes import ACCOUNT, ARTIFACTS, REPO, DevEnv

pytestmark = pytest.mark.skipif(
    shutil.which("bash") is None or shutil.which("jq") is None, reason="needs bash and jq"
)

PLATFORM_KEYS = [
    "Environment",
    "AmiId",
    "InstanceType",
    "EC2VolumeSize",
    "DatabaseInstanceClass",
    "DatabaseStorageSize",
    "DatabaseBackupRetention",
    "DatabaseDeletionProtection",
    "EnableLambdaProcessing",
    "WorkerCodeKey",
    "LambdaMemorySize",
    "LambdaConcurrencyLimit",
    "EnableScheduledShutdown",
    "ShutdownHour",
    "ShutdownMinute",
    "StartupHour",
    "StartupMinute",
    "StartupWarmupMinutes",
    "ScheduleTimezone",
    "SiteDomainName",
    "ApiDomainName",
    "AdminDomainName",
    "CognitoUserPoolId",
    "CognitoClientId",
    "HostedZoneId",
    "HostedZoneName",
    "CertificateEmail",
    "CloudFrontOriginPrefixListId",
    "AdminAllowedCidr",
    "OpenHttpPort",
    "CreateGithubOidcProvider",
    "GitHubRepository",
    "AlarmEmail",
    "MonthlyBudgetUsd",
    "SwapSizeMb",
]
STACKS = [
    "LaiDevArtifacts-dev",
    "LaiAssetStorage-dev",
    "LaiChildPhotos-dev",
    "LaiDevPlatform-dev",
    "LaiAiGuardrail-dev",
    "LaiFrontend-dev",
]


def template(keys, padding=0):
    return {
        "Description": "x" * padding,
        "Parameters": {k: {"Type": "String", "Default": ""} for k in keys},
        "Resources": {},
    }


@pytest.fixture
def dev(tmp_path):
    env = DevEnv(tmp_path)
    env.state["templates"] = {
        "LaiDevArtifacts-dev": template(["ReleaseRetentionDays"]),
        "LaiDevPlatform-dev": template(PLATFORM_KEYS),
        "LaiFrontend-dev": template(["SiteDomainName", "ApiDomainName"]),
    }
    env.script(
        "package-lambda.sh",
        'mkdir -p "$2"; printf zip >"$2/jobs-worker-0123456789abcdef.zip"\n'
        'echo "$2/jobs-worker-0123456789abcdef.zip"\n',
    )
    env.cdk_out = str(tmp_path / "cdk.out")
    return env


def run(dev, *args, **env):
    return dev.run("deploy-debug.sh", *args, LAI_CDK_OUT=dev.cdk_out, **env)


def change_sets(dev):
    return dev.state["changesets"]


def created(dev):
    return [c for c in dev.calls("aws") if c[1:3] == ["cloudformation", "create-change-set"]]


def test_plan_creates_change_sets_and_never_executes(dev):
    result = run(dev, "--plan")
    assert result.returncode == 0, result.stderr
    assert "cloudformation execute-change-set" not in dev.aws_ops()
    stacks = sorted(k.split("/")[1] for k in change_sets(dev))
    assert stacks == sorted(STACKS)
    assert all(not cs["executed"] for cs in change_sets(dev).values())
    assert "us-east-1/LaiFrontend-dev" in "".join(change_sets(dev))
    for call in created(dev):
        assert "CAPABILITY_NAMED_IAM" in call
        tags = json.loads(call[call.index("--tags") + 1])
        assert {"Key": "Environment", "Value": "dev"} in tags
    assert "Nothing was applied" in result.stderr
    # The plan synthesized for dev in this account.
    npm = dev.calls("npm")
    assert npm and "infra:synth" in npm[0]


def test_plan_parameters(dev):
    assert run(dev, "--plan").returncode == 0
    platform = next(v for k, v in change_sets(dev).items() if "/LaiDevPlatform-dev/" in k)
    params = {p["ParameterKey"]: p["ParameterValue"] for p in platform["parameters"]}
    assert platform["type"] == "UPDATE"
    assert params["Environment"] == "dev"
    assert params["AmiId"] == "ami-0123456789abcdef0"  # pinned: the deployed AMI is reused
    # Unpadded hour and minute fields (cron(35 7 * * ? *)), from the deployed values.
    assert (params["StartupHour"], params["StartupMinute"]) == ("7", "35")
    assert (params["ShutdownHour"], params["ShutdownMinute"]) == ("0", "0")
    assert "StartupTime" not in params and "ShutdownTime" not in params
    assert params["OpenHttpPort"] == "true"  # no Route 53 zone
    assert params["CloudFrontOriginPrefixListId"] == "pl-82a045eb"
    assert params["WorkerCodeKey"] == "lambda/jobs-worker-0123456789abcdef.zip"
    # D-INF-1: dev defaults to the dev- host names; production keeps the bare ones.
    assert params["SiteDomainName"] == "dev-lai.pauldimitriu.com"
    assert params["ApiDomainName"] == "dev-api.pauldimitriu.com"
    assert params["AdminDomainName"] == "dev-ladm.pauldimitriu.com"
    assert params["CreateGithubOidcProvider"] == "true"  # what the stack was created with
    assert "SwapSizeMb" not in params  # not ours to set: the template default applies


def test_refresh_ami_and_settings_override_the_deployed_values(dev):
    result = run(
        dev,
        "--plan",
        "--refresh-ami",
        LAI_AVAILABLE_BY="09:00",
        LAI_STARTUP_WARMUP_MINUTES="30",
        LAI_INSTANCE_TYPE="t4g.medium",
        LAI_SHUTDOWN_TIME="23:05",
    )
    assert result.returncode == 0, result.stderr
    platform = next(v for k, v in change_sets(dev).items() if "/LaiDevPlatform-dev/" in k)
    params = {p["ParameterKey"]: p["ParameterValue"] for p in platform["parameters"]}
    assert params["AmiId"] == "ami-0fedcba9876543210"
    assert (params["StartupHour"], params["StartupMinute"]) == ("8", "30")
    assert (params["ShutdownHour"], params["ShutdownMinute"]) == ("23", "5")
    assert params["InstanceType"] == "t4g.medium"


PROD_HOSTS = {
    "LAI_SITE_DOMAIN": "lai.pauldimitriu.com",
    "LAI_API_DOMAIN": "api.pauldimitriu.com",
    "LAI_ADMIN_DOMAIN": "ladm.pauldimitriu.com",
}
PLATFORM_HOST_KEYS = {
    "LAI_SITE_DOMAIN": "SiteDomainName",
    "LAI_API_DOMAIN": "ApiDomainName",
    "LAI_ADMIN_DOMAIN": "AdminDomainName",
}


@pytest.mark.parametrize("mode", ["--plan", "--execute"])
@pytest.mark.parametrize("variable", sorted(PROD_HOSTS))
@pytest.mark.parametrize("spelling", [str, str.upper, lambda host: host + "."])
def test_a_bare_production_host_is_refused(dev, mode, variable, spelling):
    """D-INF-1/D-INF-2: a dev run never claims lai., api. or ladm.pauldimitriu.com (exit 4)."""
    host = spelling(PROD_HOSTS[variable])
    result = run(dev, mode, LAI_DEV_ACCOUNT_ID=ACCOUNT, **{variable: host})
    assert result.returncode == 4, result.stderr
    assert "production host name" in result.stderr
    assert created(dev) == []
    assert "cloudformation execute-change-set" not in dev.aws_ops()
    assert dev.calls("npm") == []  # refused before the synth


@pytest.mark.parametrize("variable", sorted(PROD_HOSTS))
def test_a_production_host_on_the_deployed_stack_is_refused(dev, variable):
    """An unset setting reuses the deployed value: a production name there is refused too."""
    platform = dev.state["stacks"]["us-west-1/LaiDevPlatform-dev"]
    platform["Parameters"][PLATFORM_HOST_KEYS[variable]] = PROD_HOSTS[variable]
    result = run(dev, "--plan")
    assert result.returncode == 4, result.stderr
    assert PROD_HOSTS[variable] in result.stderr
    assert created(dev) == []
    # The explicit dev name wins over the deployed value.
    dev_host = "dev-" + PROD_HOSTS[variable]
    assert run(dev, "--plan", **{variable: dev_host}).returncode == 0


@pytest.mark.parametrize(
    "host", ["dev-lai.pauldimitriu.com", "lai.example.test", "lai.pauldimitriu.com.example.test"]
)
def test_non_production_hosts_are_accepted(dev, host):
    result = run(dev, "--plan", LAI_SITE_DOMAIN=host)
    assert result.returncode == 0, result.stderr
    platform = next(v for k, v in change_sets(dev).items() if "/LaiDevPlatform-dev/" in k)
    params = {p["ParameterKey"]: p["ParameterValue"] for p in platform["parameters"]}
    assert params["SiteDomainName"] == host


def test_the_example_settings_use_the_dev_hosts():
    example = (REPO / "scripts/aws/dev.env.example").read_text()
    for variable, host in PROD_HOSTS.items():
        assert f"{variable}=dev-{host}\n" in example
        assert f"{variable}={host}\n" not in example
    endpoints = (REPO / "scripts/aws/show-endpoints.sh").read_text()
    for host in PROD_HOSTS.values():
        assert f"https://dev-{host}" in endpoints
        assert f"https://{host}" not in endpoints


def test_the_dev_env_file_stays_git_ignored():
    result = subprocess.run(["git", "check-ignore", "-q", ".lai-dev.env"], cwd=REPO, check=False)
    assert result.returncode == 0, ".lai-dev.env must stay git-ignored"


def test_an_x86_instance_type_is_refused(dev):
    assert run(dev, "--plan", LAI_INSTANCE_TYPE="t3.small").returncode == 2
    assert created(dev) == []


def test_execute_requires_the_dev_account_id(dev):
    result = run(dev, "--execute")
    assert result.returncode == 4
    assert "LAI_DEV_ACCOUNT_ID" in result.stderr
    assert created(dev) == []
    result = run(dev, "--execute", LAI_DEV_ACCOUNT_ID="999999999999")
    assert result.returncode == 4
    assert created(dev) == []


def test_execute_applies_the_stacks_in_order(dev):
    result = run(dev, "--execute", LAI_DEV_ACCOUNT_ID=ACCOUNT)
    assert result.returncode == 0, result.stderr
    executed = [
        c[c.index("--stack-name") + 1]
        for c in dev.calls("aws")
        if c[1:3] == ["cloudformation", "execute-change-set"]
    ]
    assert executed == STACKS
    frontend = next(
        c
        for c in dev.calls("aws")
        if c[1:3] == ["cloudformation", "execute-change-set"] and "LaiFrontend-dev" in c
    )
    assert frontend[frontend.index("--region") + 1] == "us-east-1"
    assert f"{ARTIFACTS}/lambda/jobs-worker-0123456789abcdef.zip" in dev.state["s3"]
    assert "install-debug.sh" in result.stderr


def test_a_legacy_dev_stack_is_refused_and_never_touched(dev):
    dev.state["stacks"]["us-west-1/LaiDjangoEc2-dev"] = {
        "StackStatus": "CREATE_COMPLETE",
        "Tags": {"Environment": "dev"},
    }
    result = run(dev, "--plan")
    assert result.returncode == 5
    assert "LaiDjangoEc2-dev" in result.stderr
    assert created(dev) == []
    assert not any("LaiDjangoEc2-dev" in c and c[2] != "describe-stacks" for c in dev.calls("aws"))
    result = run(dev, "--plan", LAI_ALLOW_LEGACY_DEV_STACK="true")
    assert result.returncode == 0, result.stderr
    assert not any("LaiDjangoEc2-dev" in c and c[2] != "describe-stacks" for c in dev.calls("aws"))


def test_first_plan_defers_the_large_platform_template(dev):
    for name in ("LaiDevArtifacts-dev", "LaiDevPlatform-dev", "LaiFrontend-dev"):
        del dev.state["stacks"][
            f"{'us-east-1' if name == 'LaiFrontend-dev' else 'us-west-1'}/{name}"
        ]
    dev.state["templates"]["LaiDevPlatform-dev"] = template(PLATFORM_KEYS, padding=60000)
    result = run(
        dev,
        "--plan",
        LAI_COGNITO_USER_POOL_ID="us-west-1_AbCdEf123",
        LAI_COGNITO_CLIENT_IDS="abc123client",
    )
    assert result.returncode == 0, result.stderr
    stacks = {k.split("/")[1]: v for k, v in change_sets(dev).items()}
    assert "LaiDevPlatform-dev" not in stacks
    assert stacks["LaiDevArtifacts-dev"]["type"] == "CREATE"
    assert "deferred" in result.stderr
    assert "--execute --only LaiDevArtifacts-dev" in result.stderr


def test_a_fresh_account_needs_the_cognito_ids(dev):
    del dev.state["stacks"]["us-west-1/LaiDevPlatform-dev"]
    result = run(dev, "--plan")
    assert result.returncode == 8
    assert "LAI_COGNITO_USER_POOL_ID" in result.stderr


def test_an_existing_github_oidc_provider_is_detected(dev):
    del dev.state["stacks"]["us-west-1/LaiDevPlatform-dev"]
    dev.state["oidc_providers"] = [
        f"arn:aws:iam::{ACCOUNT}:oidc-provider/token.actions.githubusercontent.com"
    ]
    result = run(
        dev,
        "--plan",
        LAI_COGNITO_USER_POOL_ID="us-west-1_AbCdEf123",
        LAI_COGNITO_CLIENT_IDS="abc123client",
    )
    assert result.returncode == 0, result.stderr
    platform = next(v for k, v in change_sets(dev).items() if "/LaiDevPlatform-dev/" in k)
    params = {p["ParameterKey"]: p["ParameterValue"] for p in platform["parameters"]}
    assert params["CreateGithubOidcProvider"] == "false"
    assert platform["type"] == "CREATE"


def test_status_is_read_only(dev):
    result = run(dev, "--status")
    assert result.returncode == 0, result.stderr
    assert "LaiDevPlatform-dev" in result.stdout
    for op in dev.aws_ops():
        assert op.split()[1].startswith(("describe", "get", "list")), op


def test_execute_refuses_to_update_the_platform_while_stopped(dev):
    dev.state.update(ec2="stopped", rds="stopped")
    result = run(dev, "--execute", LAI_DEV_ACCOUNT_ID=ACCOUNT)
    assert result.returncode == 7
    assert "manage-dev.sh start" in result.stderr
    assert created(dev) == []


def test_a_separate_bedrock_region_moves_only_the_guardrail_stack(dev):
    """ADR-064: LAI_DEV_BEDROCK_REGION places LaiAiGuardrail-dev; EC2, RDS and SQS stay put."""
    result = run(dev, "--plan", LAI_DEV_BEDROCK_REGION="us-west-2")
    assert result.returncode == 0, result.stderr
    keys = set(change_sets(dev))
    assert any(k.startswith("us-west-2/LaiAiGuardrail-dev") for k in keys)
    for stack in STACKS:
        if stack in ("LaiAiGuardrail-dev", "LaiFrontend-dev"):
            continue
        assert any(k.startswith(f"us-west-1/{stack}") for k in keys), stack
    assert "Bedrock us-west-2" in result.stderr


@pytest.mark.parametrize("region", ["eu-west-1", "us-west-3", "ca-central-1"])
def test_a_bedrock_region_outside_the_us_profile_is_refused(dev, region):
    result = run(dev, "--plan", LAI_DEV_BEDROCK_REGION=region)
    assert result.returncode == 2
    assert "LAI_DEV_BEDROCK_REGION" in result.stderr
    assert dev.calls("aws") == []
