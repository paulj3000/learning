import { CfnRule, Fn } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

/**
 * Host names per environment (owner decisions D-INF-1 and D-INF-2, 2026-12-07): production keeps
 * the bare names, dev uses the `dev-` names. Neither environment may claim the other's names.
 * The deploy scripts enforce the same split (scripts/aws/lib-dev.sh `dev_guard_host`,
 * scripts/aws/provision.sh); these CloudFormation rules are the last line of defence.
 */
export const PROD_HOSTS = {
  site: 'lai.pauldimitriu.com',
  api: 'api.pauldimitriu.com',
  admin: 'ladm.pauldimitriu.com',
} as const;

export const DEV_HOSTS = {
  site: 'dev-lai.pauldimitriu.com',
  api: 'dev-api.pauldimitriu.com',
  admin: 'dev-ladm.pauldimitriu.com',
} as const;

/**
 * Adds a CloudFormation rule that refuses the other environment's host names: a dev stack
 * refuses the bare production names, a prod stack refuses the `dev-` names.
 */
export function refuseOtherEnvironmentHosts(
  scope: Construct,
  envName: 'dev' | 'prod',
  hosts: Record<string, string>,
): CfnRule {
  const refused = Object.values(envName === 'prod' ? DEV_HOSTS : PROD_HOSTS);
  const other = envName === 'prod' ? 'dev' : 'production';
  return new CfnRule(scope, 'HostNamesMatchEnvironment', {
    assertions: Object.entries(hosts).map(([parameter, value]) => ({
      assert: Fn.conditionNot(Fn.conditionContains(refused, value)),
      assertDescription: `${parameter} must not be a ${other} host name (${refused.join(', ')})`,
    })),
  });
}
