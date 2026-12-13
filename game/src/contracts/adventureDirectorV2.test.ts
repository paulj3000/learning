import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateAdventureDecision } from './adventureDirector';
import { DIRECTOR_PACING, validateAdventureDecisionV2 } from './adventureDirectorV2';

interface Vector {
  name: string;
  decision: unknown;
  issuePath?: string;
  /** Pinned where the message is the point (a missing nested field). */
  issueMessage?: string;
}
interface Golden {
  version: number;
  decisions: { valid: Vector[]; invalid: Vector[] };
}

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../tests/contracts/adventure-director-v2.json', import.meta.url)),
    'utf-8',
  ),
) as Golden;

describe('bounded director decision v2: golden vectors', () => {
  it.each(golden.decisions.valid.map((v) => [v.name, v.decision] as const))(
    'accepts: %s',
    (_name, decision) => {
      const result = validateAdventureDecisionV2(decision);
      expect(result.issues).toEqual([]);
      expect(result.ok).toBe(true);
    },
  );

  it.each(
    golden.decisions.invalid.map((v) => [v.name, v.decision, v.issuePath, v.issueMessage] as const),
  )('rejects: %s', (_name, decision, issuePath, issueMessage) => {
    const result = validateAdventureDecisionV2(decision);
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.path)).toContain(issuePath);
    if (issueMessage)
      expect(result.issues).toContainEqual({ path: issuePath, message: issueMessage });
  });

  it('is version 2', () => {
    expect(golden.version).toBe(2);
  });
});

describe('v2 beside v1', () => {
  it('v1 still refuses every v2 decision, so no v1 host can receive one by accident', () => {
    for (const { decision } of golden.decisions.valid) {
      expect(validateAdventureDecision(decision).ok).toBe(false);
    }
  });

  it('has no pacing value that hurries a child', () => {
    expect([...DIRECTOR_PACING]).toEqual(['STEADY', 'GENTLER', 'SUPPORT_IN_PLACE']);
  });

  it('has no pacing value that reads as stopping, a break, a countdown or leaving (ADR-053)', () => {
    const words = ['STOP', 'END', 'BREAK', 'PAUSE', 'LEAVE', 'EXIT', 'QUIT', 'REST', 'TIME'];
    for (const value of DIRECTOR_PACING) {
      for (const word of [...words, 'FINISH', 'LATER', 'BYE', 'FAST', 'HURRY']) {
        expect(value).not.toContain(word);
      }
    }
  });

  it('states in the contract that no host may map pacing to stopping or leaving', () => {
    const source = readFileSync(
      fileURLToPath(new URL('./adventureDirectorV2.ts', import.meta.url)),
      'utf-8',
    );
    expect(source).toContain('No pacing value may end, pause, time-limit or suggest leaving play');
  });

  it('rejects a non-object without throwing', () => {
    for (const input of [null, [], 'decision', 2]) {
      expect(validateAdventureDecisionV2(input).ok).toBe(false);
    }
  });
});
