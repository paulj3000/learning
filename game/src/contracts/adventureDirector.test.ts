import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  ADVENTURE_SIGNAL_TYPES,
  createAdventureSignal,
  validateAdventureDecision,
  validateAdventureSignal,
} from './adventureDirector';

interface Vector {
  name: string;
  issuePath?: string;
}
interface Golden {
  version: number;
  signals: { valid: (Vector & { signal: unknown })[]; invalid: (Vector & { signal: unknown })[] };
  decisions: {
    valid: (Vector & { decision: unknown })[];
    invalid: (Vector & { decision: unknown })[];
  };
}

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../tests/contracts/adventure-director-v1.json', import.meta.url)),
    'utf-8',
  ),
) as Golden;

describe('adventure director contract v1: golden vectors', () => {
  it.each(golden.signals.valid.map((v) => [v.name, v.signal] as const))(
    'accepts signal: %s',
    (_name, signal) => {
      const result = validateAdventureSignal(signal);
      expect(result.issues).toEqual([]);
      expect(result.ok).toBe(true);
    },
  );

  it.each(golden.signals.invalid.map((v) => [v.name, v.signal, v.issuePath] as const))(
    'rejects signal: %s',
    (_name, signal, issuePath) => {
      const result = validateAdventureSignal(signal);
      expect(result.ok).toBe(false);
      expect(result.issues.map((i) => i.path)).toContain(issuePath);
    },
  );

  it.each(golden.decisions.valid.map((v) => [v.name, v.decision] as const))(
    'accepts decision: %s',
    (_name, decision) => {
      const result = validateAdventureDecision(decision);
      expect(result.issues).toEqual([]);
      expect(result.ok).toBe(true);
    },
  );

  it.each(golden.decisions.invalid.map((v) => [v.name, v.decision, v.issuePath] as const))(
    'rejects decision: %s',
    (_name, decision, issuePath) => {
      const result = validateAdventureDecision(decision);
      expect(result.ok).toBe(false);
      expect(result.issues.map((i) => i.path)).toContain(issuePath);
    },
  );

  it('covers every signal type with a valid vector', () => {
    const covered = new Set(golden.signals.valid.map((v) => (v.signal as { type: string }).type));
    expect([...covered].sort()).toEqual([...ADVENTURE_SIGNAL_TYPES].sort());
  });
});

describe('createAdventureSignal', () => {
  const context = { realmId: 'treasure-rush', adventureId: null, sessionRef: null };

  it('builds a valid signal', () => {
    const signal = createAdventureSignal(
      context,
      'help.requested',
      { challengeId: 'chest:counting-1' },
      { newSignalId: () => 'signal-0100' },
    );
    expect(signal).toEqual({
      schema: 'lai.adventure-signal',
      version: 1,
      signalId: 'signal-0100',
      realmId: 'treasure-rush',
      adventureId: null,
      sessionRef: null,
      type: 'help.requested',
      payload: { challengeId: 'chest:counting-1' },
    });
  });

  it('defaults to a random UUID signal id', () => {
    const signal = createAdventureSignal(context, 'area.entered', { areaId: 'creek-landing' });
    expect(validateAdventureSignal(signal).ok).toBe(true);
  });

  it('refuses free text where an id belongs', () => {
    expect(() =>
      createAdventureSignal(context, 'area.entered', { areaId: 'the place I like' }),
    ).toThrow(TypeError);
  });
});
