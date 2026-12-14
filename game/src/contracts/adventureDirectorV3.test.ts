import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateAdventureDecision } from './adventureDirector';
import { validateAdventureDecisionV2 } from './adventureDirectorV2';
import { ROUTE_VARIANT_KEYS, validateAdventureDecisionV3 } from './adventureDirectorV3';

interface Vector {
  name: string;
  decision: unknown;
  issuePath?: string;
  issueMessage?: string;
}
interface Golden {
  version: number;
  decisions: { valid: Vector[]; invalid: Vector[] };
}

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../tests/contracts/adventure-director-v3.json', import.meta.url)),
    'utf-8',
  ),
) as Golden;

describe('bounded director decision v3: golden vectors', () => {
  it.each(golden.decisions.valid.map((v) => [v.name, v.decision] as const))(
    'accepts: %s',
    (_name, decision) => {
      const result = validateAdventureDecisionV3(decision);
      expect(result.issues).toEqual([]);
      expect(result.ok).toBe(true);
    },
  );

  it.each(
    golden.decisions.invalid.map((v) => [v.name, v.decision, v.issuePath, v.issueMessage] as const),
  )('rejects: %s', (_name, decision, issuePath, issueMessage) => {
    const result = validateAdventureDecisionV3(decision);
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.path)).toContain(issuePath);
    if (issueMessage)
      expect(result.issues).toContainEqual({ path: issuePath, message: issueMessage });
  });

  it('is version 3', () => {
    expect(golden.version).toBe(3);
  });
});

describe('v3 beside v1 and v2', () => {
  it('v1 and v2 still refuse every v3 decision', () => {
    for (const { decision } of golden.decisions.valid) {
      expect(validateAdventureDecision(decision).ok).toBe(false);
      expect(validateAdventureDecisionV2(decision).ok).toBe(false);
    }
  });

  it('a route variant names a quest objective and nothing else', () => {
    expect([...ROUTE_VARIANT_KEYS]).toEqual(['questId', 'objectiveId']);
  });

  it('reports a missing shared key once', () => {
    const decision = { ...(golden.decisions.valid[0].decision as Record<string, unknown>) };
    delete decision.pacing;
    const issues = validateAdventureDecisionV3(decision).issues;
    expect(issues.filter((i) => i.path === 'pacing' && i.message === 'is required')).toHaveLength(
      1,
    );
  });

  it('states in the contract that a variant never moves the child', () => {
    const source = readFileSync(
      fileURLToPath(new URL('./adventureDirectorV3.ts', import.meta.url)),
      'utf-8',
    );
    expect(source).toContain('A route variant never moves the child');
  });

  it('rejects a non-object without throwing', () => {
    for (const input of [null, [], 'decision', 3]) {
      expect(validateAdventureDecisionV3(input).ok).toBe(false);
    }
  });
});
