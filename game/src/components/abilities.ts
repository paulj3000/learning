/**
 * Zone-scoped abilities (Treasure Rush 2 ER-04, `gameplay.abilities`): a pickup (an existing
 * collectible) grants an ability, and while the child stands inside any of that ability's authored
 * zones a movement override applies (today only `jumpHeight`, 0.2 to 2.5 m). It is opt-in: with
 * no `gameplay.abilities` in an Area nothing changes and no event below exists.
 *
 * The engine never grades. It reports two world facts as presentation events and exposes the
 * current override; what the ability means to the story is the host's and Django's.
 *
 * Rules (each is tested):
 * - NO TIMER. An ability never expires by time while the child is inside its zones, and no API
 *   or event exposes a remaining time. The only time constant is the fixed fade below.
 * - Owned for the session. The first pickup emits `AbilityGained` once. After that the ability
 *   stays owned and re-applies every time the child is inside one of its zones, with no second
 *   pickup and no second `AbilityGained`. The engine stores nothing across visits: the host
 *   persists ownership and passes it back as `alreadyGranted` (silent, no event).
 * - Entering a zone applies the override at once (full weight). Leaving every zone emits
 *   `AbilityEnded { reason: 'LEFT_ZONES' }` and fades the override back to the configured
 *   movement over `ABILITY_FADE_SECONDS` (a fixed 0.5 s, not authorable). Re-entering during the
 *   fade restores full weight at once. The fade is a blend, never a countdown to an end.
 * - Recovery. A `PlayerRecovered` (hazard, fall, respawn) withdraws every active ability at
 *   once, without fading, and emits `AbilityEnded { reason: 'RECOVERED' }`. Ownership is kept. If
 *   the respawn point is inside a zone the override applies again on the next step, silently.
 *   `AbilityEnded` therefore closes every active period, and a period opens either with
 *   `AbilityGained` (first pickup) or silently on re-entry; hosts read `isActive` for the state.
 * - Several abilities: the override with the highest `jumpHeight` among those with weight above
 *   zero wins, with that ability's weight.
 *
 * Zones are axis-aligned boxes tested on the child's feet position.
 */

import type { ValidationIssue } from '../core/errors';
import { defineService } from '../core/services';
import { PLAYER_ENTITY_ID, PlayerTransformComponent } from '../contracts/player';
import { rectContains, type Rect } from './geometry';
import { COLLECTIBLES_CAPABILITY_ID } from './collectibles';
import { emitPresentation, onPresentation } from './common';
import type { GameplayCapabilityDefinition } from './layout';
import { configRoot, Issues, isRecord } from './validate';

declare module './common' {
  interface GameplayPresentationEventMap {
    /** ER-04: an ability was granted by its pickup (first pickup only). Presentation only. */
    AbilityGained: { abilityId: string; pickupId: string };
    /** ER-04: an ability's effect ended (left every zone, or a recovery). Never a time-out. */
    AbilityEnded: { abilityId: string; reason: 'LEFT_ZONES' | 'RECOVERED' };
  }
}

/** What an ability changes while active. Only `jumpHeight` exists; speed or pickup radius may be added. */
export interface AbilityOverride {
  /** Jump height in metres, within the jump limits (0.2 to 2.5). */
  jumpHeight?: number;
}

export interface AbilityZone extends Rect {
  /** Feet height range of the zone, metres. Defaults span any height. */
  minY: number;
  maxY: number;
}

export interface AbilitySpec {
  id: string;
  /** The collectible id whose pickup grants this ability. */
  grantedBy: string;
  zones: AbilityZone[];
  override: AbilityOverride;
}

export interface AbilitiesConfig {
  abilities: AbilitySpec[];
  /** Host restore: owned from the start (no `AbilityGained`). */
  alreadyGranted: string[];
}

export const ABILITY_LIMITS = Object.freeze({
  maxAbilities: 8,
  maxZonesPerAbility: 8,
  jumpHeight: Object.freeze({ min: 0.2, max: 2.5 }),
});

/** Seconds the override takes to fade back after the child leaves every zone. Fixed. */
export const ABILITY_FADE_SECONDS = 0.5;

export type AbilityEndReason = 'LEFT_ZONES' | 'RECOVERED';

export const ABILITIES_CAPABILITY_ID = 'gameplay.abilities';

const OVERRIDE_KEYS = ['jumpHeight'] as const;
const Y_BOUND = 1000;

export function validateAbilitiesConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const grantedBy = new Map<string, string>();
  const abilities = issues.records(
    root.abilities,
    'abilities',
    (item, path): AbilitySpec => {
      const id = issues.id(item.id, `${path}.id`);
      const pickup = issues.id(item.grantedBy, `${path}.grantedBy`);
      if (pickup) {
        const owner = grantedBy.get(pickup);
        if (owner !== undefined) {
          issues.add(`${path}.grantedBy`, `"${pickup}" already grants "${owner}"`);
        } else {
          grantedBy.set(pickup, id);
        }
      }
      const zones: AbilityZone[] = [];
      if (!Array.isArray(item.zones) || item.zones.length === 0) {
        issues.add(`${path}.zones`, 'must be a non-empty list of boxes');
      } else {
        if (item.zones.length > ABILITY_LIMITS.maxZonesPerAbility) {
          issues.add(`${path}.zones`, `has more than ${ABILITY_LIMITS.maxZonesPerAbility} entries`);
        }
        item.zones.slice(0, ABILITY_LIMITS.maxZonesPerAbility).forEach((zone: unknown, at) => {
          const zonePath = `${path}.zones[${at}]`;
          if (!isRecord(zone)) {
            issues.add(zonePath, 'must be an object');
            return;
          }
          const rect = issues.rect(zone, zonePath);
          const minY = issues.num(zone.minY, `${zonePath}.minY`, -Y_BOUND, Y_BOUND, -Y_BOUND);
          const maxY = issues.num(zone.maxY, `${zonePath}.maxY`, -Y_BOUND, Y_BOUND, Y_BOUND);
          if (minY >= maxY) issues.add(zonePath, 'minY must be less than maxY');
          zones.push({ ...rect, minY, maxY });
        });
      }
      const override: AbilityOverride = {};
      const raw = item.override;
      if (!isRecord(raw)) {
        issues.add(`${path}.override`, 'must be an object with jumpHeight');
      } else {
        for (const key of Object.keys(raw)) {
          if (!(OVERRIDE_KEYS as readonly string[]).includes(key)) {
            issues.add(`${path}.override.${key}`, 'is not an ability setting');
          }
        }
        if (raw.jumpHeight === undefined) {
          issues.add(`${path}.override.jumpHeight`, 'is required (the only override today)');
        } else {
          override.jumpHeight = issues.num(
            raw.jumpHeight,
            `${path}.override.jumpHeight`,
            ABILITY_LIMITS.jumpHeight.min,
            ABILITY_LIMITS.jumpHeight.max,
          );
        }
      }
      return { id, grantedBy: pickup, zones, override };
    },
    (a) => a.id,
    ABILITY_LIMITS.maxAbilities,
  );
  let alreadyGranted: string[] = [];
  if (root.alreadyGranted !== undefined && !Array.isArray(root.alreadyGranted)) {
    issues.add('alreadyGranted', 'must be a list');
  } else if (Array.isArray(root.alreadyGranted)) {
    alreadyGranted = root.alreadyGranted.map((v: unknown, i) =>
      issues.id(v, `alreadyGranted[${i}]`),
    );
    const known = new Set(abilities.map((a) => a.id));
    alreadyGranted.forEach((id, i) => {
      if (id && !known.has(id)) issues.add(`alreadyGranted[${i}]`, `unknown ability "${id}"`);
    });
  }
  return issues.result<AbilitiesConfig>({ abilities, alreadyGranted });
}

/** Cross-check with the area's collectibles: every `grantedBy` must be a real pickup. */
export function validateAbilitiesAgainstLayout(layout: {
  abilities: AbilitiesConfig;
  collectibleIds: ReadonlySet<string>;
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const ability of layout.abilities.abilities) {
    if (!layout.collectibleIds.has(ability.grantedBy)) {
      issues.push({
        path: `abilities.${ability.id}.grantedBy`,
        message: `collectible "${ability.grantedBy}" does not exist`,
      });
    }
  }
  return issues;
}

/** The override in force now. `weight` is the fade blend, 1 inside a zone down to 0 (not a time). */
export interface ActiveAbilityOverride {
  jumpHeight: number;
  weight: number;
}

export interface AbilitiesApi {
  owns(abilityId: string): boolean;
  /** Owned, and the child is in one of its zones now (the override applies at full weight). */
  isActive(abilityId: string): boolean;
  ownedIds(): string[];
  activeIds(): string[];
  /** The movement override to apply, or null when none is active or fading. */
  movementOverride(): ActiveAbilityOverride | null;
}

export const AbilitiesService = defineService<AbilitiesApi>('gameplay.abilities.api');

interface AbilityState {
  spec: AbilitySpec;
  owned: boolean;
  active: boolean;
  /** 1 while active, fading to 0 after the child leaves. */
  weight: number;
}

function inZone(zone: AbilityZone, x: number, y: number, z: number): boolean {
  return rectContains(zone, x, z) && y >= zone.minY && y <= zone.maxY;
}

export const abilitiesCapability: GameplayCapabilityDefinition<AbilitiesConfig> = {
  id: ABILITIES_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Opt-in zone abilities: a pickup grants an ability whose movement override (jump height) applies inside its zones and fades after leaving. No timer.',
  requires: [COLLECTIBLES_CAPABILITY_ID],
  defaults: { abilities: [], alreadyGranted: [] },
  validate: validateAbilitiesConfig,
  validateLayout(layout) {
    if (!layout.abilities) {
      return [];
    }
    return validateAbilitiesAgainstLayout({
      abilities: layout.abilities,
      collectibleIds: new Set((layout.collectibles?.collectibles ?? []).map((c) => c.id)),
    });
  },
  install(runtime, config) {
    const granted = new Set(config.alreadyGranted);
    const states: AbilityState[] = config.abilities.map((spec) => ({
      spec,
      owned: granted.has(spec.id),
      active: false,
      weight: 0,
    }));
    const byPickup = new Map(states.map((s) => [s.spec.grantedBy, s]));

    let recovered = false;
    const offs = [
      runtime.events.on(
        'PlayerRecovered' as never,
        (() => {
          recovered = true;
        }) as never,
      ),
      onPresentation(runtime, 'CollectiblePickedUp', ({ collectibleId }) => {
        const state = byPickup.get(collectibleId);
        if (state && !state.owned) {
          state.owned = true;
          emitPresentation(runtime, 'AbilityGained', {
            abilityId: state.spec.id,
            pickupId: collectibleId,
          });
        }
      }),
    ];

    const api: AbilitiesApi = {
      owns: (id) => states.find((s) => s.spec.id === id)?.owned ?? false,
      isActive: (id) => states.find((s) => s.spec.id === id)?.active ?? false,
      ownedIds: () => states.filter((s) => s.owned).map((s) => s.spec.id),
      activeIds: () => states.filter((s) => s.active).map((s) => s.spec.id),
      movementOverride() {
        let best: ActiveAbilityOverride | null = null;
        for (const state of states) {
          const height = state.spec.override.jumpHeight;
          if (state.weight <= 0 || height === undefined) continue;
          if (best === null || height > best.jumpHeight) {
            best = { jumpHeight: height, weight: state.weight };
          }
        }
        return best;
      },
    };
    const removeService = runtime.services.provide(AbilitiesService, api);

    const removeSystem = runtime.systems.add({
      id: 'gameplay.abilities',
      // After movement (-100), platforms (-10), carry (10) and target commits (20).
      phase: 'simulation',
      order: 22,
      update({ dt }) {
        const wasRecovered = recovered;
        recovered = false;
        const entity = runtime.world.bySemanticId(PLAYER_ENTITY_ID);
        const transform =
          entity === undefined ? undefined : runtime.world.get(entity, PlayerTransformComponent);
        if (!transform) return;
        const { x, y, z } = transform.position;
        for (const state of states) {
          if (wasRecovered) {
            if (state.active) {
              emitPresentation(runtime, 'AbilityEnded', {
                abilityId: state.spec.id,
                reason: 'RECOVERED',
              });
            }
            state.active = false;
            state.weight = 0;
          }
          const inside = state.owned && state.spec.zones.some((zone) => inZone(zone, x, y, z));
          if (inside) {
            state.active = true;
            state.weight = 1;
          } else {
            if (state.active) {
              state.active = false;
              emitPresentation(runtime, 'AbilityEnded', {
                abilityId: state.spec.id,
                reason: 'LEFT_ZONES',
              });
            }
            if (state.weight > 0) {
              state.weight = Math.max(0, state.weight - dt / ABILITY_FADE_SECONDS);
            }
          }
        }
      },
    });

    return () => {
      removeSystem();
      removeService();
      for (const off of offs) off();
    };
  },
};
