// @vitest-environment node
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { DevPlatformStack } from './devPlatformStack';
import { DjangoEc2Stack } from './djangoEc2Stack';
import { FRONTEND_REGION, FrontendStack } from './frontendStack';
import { DEV_HOSTS, PROD_HOSTS } from './hostNames';

/**
 * DEV-ENV-01 (owner decisions D-INF-1 and D-INF-2): dev uses dev-lai, dev-api and dev-ladm, prod
 * keeps lai, api and ladm, and neither may claim the other's names. Synthesized in memory; no AWS.
 */

const REPO = 'paulj3000/learning';
const west = { account: '123456789012', region: 'us-west-1' };
const east = { account: '123456789012', region: FRONTEND_REGION };

type Json = Record<string, unknown>;
type Assertion = { Assert: Json; AssertDescription: string };
type Rules = Record<string, { Assertions: Assertion[]; RuleCondition?: Json }>;

function rulesOf(template: Template): Rules {
  return ((template.toJSON() as { Rules?: Rules }).Rules ?? {}) as Rules;
}

/** Evaluates the rule functions these assertions use (Fn::Not, Fn::Contains, Ref). */
function evaluate(node: unknown, values: Record<string, string>): unknown {
  if (Array.isArray(node)) return node.map((item) => evaluate(item, values));
  if (node && typeof node === 'object') {
    const [[fn, arg]] = Object.entries(node as Json);
    if (fn === 'Ref') return values[arg as string];
    if (fn === 'Fn::Not') return !evaluate((arg as unknown[])[0], values);
    if (fn === 'Fn::Contains') {
      const [list, value] = evaluate(arg, values) as [string[], string];
      return list.includes(value);
    }
    throw new Error(`unexpected rule function ${fn}`);
  }
  return node;
}

/** True when every assertion of the host-name rule holds for these parameter values. */
function accepts(rules: Rules, values: Record<string, string>): boolean {
  return rules.HostNamesMatchEnvironment.Assertions.every((a) => evaluate(a.Assert, values));
}

const prodValues = {
  SiteDomainName: PROD_HOSTS.site,
  ApiDomainName: PROD_HOSTS.api,
  AdminDomainName: PROD_HOSTS.admin,
};
const devValues = {
  SiteDomainName: DEV_HOSTS.site,
  ApiDomainName: DEV_HOSTS.api,
  AdminDomainName: DEV_HOSTS.admin,
};

describe('host names per environment', { timeout: 60_000 }, () => {
  it('names dev-lai, dev-api and dev-ladm for dev and the bare names for prod', () => {
    expect(DEV_HOSTS).toEqual({
      site: 'dev-lai.pauldimitriu.com',
      api: 'dev-api.pauldimitriu.com',
      admin: 'dev-ladm.pauldimitriu.com',
    });
    expect(PROD_HOSTS).toEqual({
      site: 'lai.pauldimitriu.com',
      api: 'api.pauldimitriu.com',
      admin: 'ladm.pauldimitriu.com',
    });
  });

  describe('LaiDevPlatform-dev', () => {
    const template = Template.fromStack(
      new DevPlatformStack(new App(), 'LaiDevPlatform-dev', { env: west, githubRepository: REPO }),
    );
    const json = template.toJSON() as { Parameters: Record<string, Json> };
    const rules = rulesOf(template);

    it('defaults to the dev- host names', () => {
      expect(json.Parameters.SiteDomainName.Default).toBe('dev-lai.pauldimitriu.com');
      expect(json.Parameters.ApiDomainName.Default).toBe('dev-api.pauldimitriu.com');
      expect(json.Parameters.AdminDomainName.Default).toBe('dev-ladm.pauldimitriu.com');
    });

    it('refuses every bare production host name, one assertion per parameter', () => {
      const rule = rules.HostNamesMatchEnvironment;
      expect(rule.RuleCondition).toBeUndefined(); // always applies
      expect(rule.Assertions).toHaveLength(3);
      expect(accepts(rules, devValues)).toBe(true);
      for (const [parameter, host] of Object.entries(prodValues)) {
        expect(accepts(rules, { ...devValues, [parameter]: host }), parameter).toBe(false);
      }
      expect(accepts(rules, { ...devValues, SiteDomainName: 'lai.example.test' })).toBe(true);
      expect(JSON.stringify(rule)).toContain('production host name');
    });
  });

  describe('LaiFrontend-<env>', () => {
    const frontend = (envName: 'dev' | 'prod') =>
      rulesOf(
        Template.fromStack(
          new FrontendStack(new App(), `LaiFrontend-${envName}`, {
            envName,
            env: east,
            githubRepository: REPO,
          }),
        ),
      );

    it('dev refuses the bare production site and API hosts', () => {
      const rules = frontend('dev');
      expect(rules.HostNamesMatchEnvironment.Assertions).toHaveLength(2);
      expect(accepts(rules, devValues)).toBe(true);
      expect(accepts(rules, { ...devValues, SiteDomainName: PROD_HOSTS.site })).toBe(false);
      expect(accepts(rules, { ...devValues, ApiDomainName: PROD_HOSTS.api })).toBe(false);
    });

    it('prod refuses the dev- site and API hosts and keeps the bare ones', () => {
      const rules = frontend('prod');
      expect(accepts(rules, prodValues)).toBe(true);
      expect(accepts(rules, { ...prodValues, SiteDomainName: DEV_HOSTS.site })).toBe(false);
      expect(accepts(rules, { ...prodValues, ApiDomainName: DEV_HOSTS.api })).toBe(false);
      expect(JSON.stringify(rules.HostNamesMatchEnvironment)).toContain('dev host name');
    });
  });

  describe('LaiDjangoEc2-<env>', () => {
    const django = (envName: 'dev' | 'prod') =>
      rulesOf(
        Template.fromStack(
          new DjangoEc2Stack(new App(), `LaiDjangoEc2-${envName}`, {
            envName,
            env: west,
            githubRepository: REPO,
          }),
        ),
      );

    it('prod refuses the dev- API and admin hosts and keeps the bare ones', () => {
      const rules = django('prod');
      expect(rules.HostNamesMatchEnvironment.Assertions).toHaveLength(2);
      expect(accepts(rules, prodValues)).toBe(true);
      expect(accepts(rules, { ...prodValues, ApiDomainName: DEV_HOSTS.api })).toBe(false);
      expect(accepts(rules, { ...prodValues, AdminDomainName: DEV_HOSTS.admin })).toBe(false);
    });

    it('leaves the legacy dev stack without the rule (never overwritten from here)', () => {
      expect(django('dev').HostNamesMatchEnvironment).toBeUndefined();
    });
  });
});
