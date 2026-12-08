import { describe, expect, it } from 'vitest';
import type { AllPresentationEvents, GameplayPresentationEventMap } from '../components/common';
import type { EngineCarryEventMap, EnginePresentationEventMap } from './engineEvents';
import { ENGINE_CARRY_EVENT_NAMES } from './engineEvents';

/**
 * ER-10: the carry events are declared once, in `contracts/engineEvents.ts`, and the carry
 * component merges them into `GameplayPresentationEventMap`. A type error here means the two
 * drifted. They stay out of `EnginePresentationEventMap`, whose every event must also exist on
 * the island-map bus (`react/.../engineEventParity.test.ts`).
 */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type CarryName = keyof EngineCarryEventMap;

const inGameplayMap: {
  [K in CarryName]: Same<EngineCarryEventMap[K], GameplayPresentationEventMap[K]>;
}[CarryName] = true;
const inAllEvents: {
  [K in CarryName]: Same<EngineCarryEventMap[K], AllPresentationEvents[K]>;
}[CarryName] = true;
const notInIslandParityMap: Extract<CarryName, keyof EnginePresentationEventMap> extends never
  ? true
  : false = true;
const namesListed: Exclude<CarryName, (typeof ENGINE_CARRY_EVENT_NAMES)[number]> extends never
  ? true
  : false = true;

describe('carry event contract (ER-10)', () => {
  it('matches the component event map and stays out of the island-map parity map', () => {
    expect(inGameplayMap).toBe(true);
    expect(inAllEvents).toBe(true);
    expect(notInIslandParityMap).toBe(true);
    expect(namesListed).toBe(true);
  });

  it('lists every carry event once', () => {
    expect([...ENGINE_CARRY_EVENT_NAMES].sort()).toEqual([
      'ObjectDeposited',
      'ObjectPickedUp',
      'ObjectReturned',
    ]);
  });
});
