/**
 * LAI-14 cross-realm validation: the NAV-ENGINE-01 graph validator (`validateNavigationScene`,
 * #302) over every server-built realm, which #302's own test (source manifests only) does not
 * reach. Per realm and band it checks that the spawn and every checkpoint stand on walkable
 * ground and that every required interaction and adventure step has a walking route (no jump)
 * from the spawn, in the start or the progressed world state (`navigationScene.ts`).
 *
 * Findings that exist today are in {@link KNOWN_FINDINGS}, each with its card and a note. A real
 * defect has its own card; an optional route the walk validator cannot judge (a jump, a ride)
 * points at ENG-V1-00. Recorded 2026-12-12 against #302's head `e17ce289` (main `8c888709`).
 * GE-NAV-VAL-01 (LAI-11) taught the validator stairs, ramps of steps and raised floors, and reach
 * to the edge of a large solid object; the 66 entries that were only those are removed.
 */
import { afterAll, describe, expect, it } from 'vitest';
import {
  navigationFindingKey,
  validateNavigationScene,
  type NavigationFinding,
  type NavigationGraphScene,
} from '@lai/game-engine/navigation';
import {
  publishRegionCheckpoints,
  unpublishRegionCheckpoints,
} from '../../features/discovery/checkpoints';
import { crossRealmScene } from './navigationScene';
import { SERVER_REALMS, type ServerRealm } from './serverRealms';

/** LAI-14-XRV-01: Treasure Cove's hidden grove chest has no 1 m way in (real defect). */
const LAI_14_XRV_01 = 'https://trello.com/c/KUKP3z3S';
/** ENG-V1-00: optional jump and ride routes, which a walk validator never takes. */
const ENG_V1_00 = 'https://trello.com/c/m0zje5c0';

type FindingKind = 'defect' | 'optional';

interface KnownFinding {
  key: string;
  card: string;
  /** `defect`: a real fault. The others are what the flat-ground validator cannot judge. */
  kind: FindingKind;
  note: string;
}

const OPTIONAL = 'Optional pickup on a jump or ride route; no adventure step requires it.';

const unreachable = (scene: string, subject: string) =>
  `REQUIRED_INTERACTION_UNREACHABLE|${scene}|${subject}`;

function entries(
  scene: string,
  region: string,
  kind: FindingKind,
  subjects: readonly string[],
  note: string,
  card = ENG_V1_00,
): KnownFinding[] {
  return subjects.map((subject) => ({
    key: unreachable(scene, `${region}:${subject}`),
    card,
    kind,
    note,
  }));
}

const KNOWN_FINDINGS: readonly KnownFinding[] = [
  ...entries(
    'treasure-rush-cove',
    'treasure-rush-cove',
    'defect',
    ['chest:cove-grove-chest'],
    'Required stage-2 chest. The hiding bushes (derived colliders) and grove boulders 0 and 1 ' +
      'leave exits of 0.82 m and 0.70 m, under the 1 m authored minimum.',
    LAI_14_XRV_01,
  ),
  ...entries(
    'firepeak-heart',
    'firepeak-heart',
    'optional',
    ['pickup:fh-shard-lava-jumper'],
    `${OPTIONAL} (The lava stepping stones, OPTIONAL_ROUTES in firepeak_heart_layout.py.)`,
  ),
  ...entries(
    'crocodile-creek',
    'crocodile-creek',
    'optional',
    [
      'pickup:cc-doubloon-07',
      'pickup:cc-doubloon-08',
      'pickup:cc-doubloon-09',
      'pickup:cc-doubloon-10',
    ],
    `${OPTIONAL} (The raft islet, reached by the moving rafts.)`,
  ),
];

interface Checked {
  realm: ServerRealm;
  scene: NavigationGraphScene;
  findings: NavigationFinding[];
}

/**
 * Validating a realm is CPU-bound (North Pole about 0.9 s per band locally, several times that on
 * a loaded CI runner), so each realm is built and validated lazily in its own test with its own
 * budget, never in one hook for all of them (a single 10 s hook timed out in CI). The results are
 * cached; the cross-realm tests read the cache and fill any gap themselves (a filtered run).
 */
const REALM_TIMEOUT_MS = 60_000;
const ALL_REALMS_TIMEOUT_MS = 180_000;

const cache = new Map<string, Promise<Checked>>();

function check(realm: ServerRealm): Promise<Checked> {
  let entry = cache.get(realm.id);
  if (!entry) {
    entry = realm.build().then((built) => {
      publishRegionCheckpoints(realm.regionId, built.checkpoints);
      const scene = crossRealmScene(built.manifest, {
        id: realm.id,
        ...(realm.band ? { band: realm.band } : {}),
      });
      return { realm, scene, findings: validateNavigationScene(scene, { routes: [] }) };
    });
    cache.set(realm.id, entry);
  }
  return entry;
}

const checkedAll = async (): Promise<Checked[]> => {
  const out: Checked[] = [];
  for (const realm of SERVER_REALMS) out.push(await check(realm));
  return out;
};

afterAll(() => {
  for (const regionId of new Set(SERVER_REALMS.map((realm) => realm.regionId))) {
    unpublishRegionCheckpoints(regionId);
  }
});

const allFindings = async () => (await checkedAll()).flatMap((entry) => entry.findings);
const sceneOf = async (id: string) =>
  (await check(SERVER_REALMS.find((realm) => realm.id === id)!)).scene;
const keysOf = (scene: NavigationGraphScene) =>
  validateNavigationScene(scene, { routes: [] }).map(navigationFindingKey);

describe('cross-realm navigation over every server-built realm (LAI-14, NAV-ENGINE-01)', () => {
  it.each(SERVER_REALMS.map((realm) => [realm.id, realm] as const))(
    '%s: builds into a validator scene with both world states',
    async (_id, realm) => {
      const { scene } = await check(realm);
      expect(scene.states.map((state) => state.label)).toEqual(['start', 'progressed']);
      expect(scene.requiredInteractionIds?.length ?? 0).toBeGreaterThan(0);
    },
    REALM_TIMEOUT_MS,
  );

  it(
    'checks every server realm',
    async () => {
      expect((await checkedAll()).map((entry) => entry.realm.id)).toEqual(
        SERVER_REALMS.map((realm) => realm.id),
      );
    },
    ALL_REALMS_TIMEOUT_MS,
  );

  it(
    'puts every spawn and checkpoint on walkable ground',
    async () => {
      const offGround = (await allFindings()).filter(
        (finding) =>
          finding.kind === 'SPAWN_OFF_WALKABLE' || finding.kind === 'CHECKPOINT_OFF_WALKABLE',
      );
      expect(offGround).toEqual([]);
    },
    ALL_REALMS_TIMEOUT_MS,
  );

  it(
    'catches an off-ground spawn and checkpoint on a copied scene (control)',
    async () => {
      const base = await sceneOf('treasure-rush-cove+pirates-leap');
      const wall = base.states[0]!.input.colliders.find((collider) => collider.max.y > 1)!;
      const inside = { x: (wall.min.x + wall.max.x) / 2, z: (wall.min.z + wall.max.z) / 2 };
      const keys = keysOf({
        ...base,
        spawn: { id: 'control-spawn', ...inside },
        checkpoints: [{ id: 'control-checkpoint', ...inside }],
      });
      expect(keys).toContain(`SPAWN_OFF_WALKABLE|${base.id}|control-spawn`);
      expect(keys).toContain(`CHECKPOINT_OFF_WALKABLE|${base.id}|control-checkpoint`);
    },
    REALM_TIMEOUT_MS,
  );

  it(
    'opens a quest gate in the progressed state (Treasure Cove spyglass, control)',
    async () => {
      const base = await sceneOf('treasure-rush-cove');
      const spyglass = unreachable(base.id, 'treasure-rush-cove:chest:cove-lookout-spyglass');
      expect(keysOf({ ...base, states: [base.states[0]!] })).toContain(spyglass);
      expect(keysOf(base)).not.toContain(spyglass);
    },
    REALM_TIMEOUT_MS,
  );

  it(
    'makes a signal-switched platform a path once progressed (Heart lava bridge, control)',
    async () => {
      const base = await sceneOf('firepeak-heart');
      const startOnly = keysOf({ ...base, states: [base.states[0]!] });
      expect(startOnly.length).toBeGreaterThan(keysOf(base).length);
    },
    REALM_TIMEOUT_MS,
  );

  it(
    'climbs authored stairs only: without the observatory stairs the console is unreachable (control)',
    async () => {
      const base = await sceneOf('north-pole-village@EXPLORER');
      const console_ = unreachable(base.id, 'north-pole-village:puzzle:np-obs-final-console');
      expect(keysOf(base)).not.toContain(console_);
      const withoutStairs: NavigationGraphScene = {
        ...base,
        states: base.states.map((state) => ({
          ...state,
          input: {
            ...state.input,
            colliders: state.input.colliders.filter((c) => !c.id?.startsWith('np-stair-obs-')),
          },
        })),
      };
      expect(keysOf(withoutStairs)).toContain(console_);
    },
    REALM_TIMEOUT_MS,
  );

  it(
    'finds nothing beyond the documented allowlist',
    async () => {
      const allowed = new Set(KNOWN_FINDINGS.map((entry) => entry.key));
      const unexpected = (await allFindings()).filter(
        (finding) => !allowed.has(navigationFindingKey(finding)),
      );
      expect(unexpected).toEqual([]);
    },
    ALL_REALMS_TIMEOUT_MS,
  );

  it(
    'lists no allowlist entry that no longer occurs (remove it in the fixing PR)',
    async () => {
      const found = new Set((await allFindings()).map(navigationFindingKey));
      expect(
        KNOWN_FINDINGS.filter((entry) => !found.has(entry.key)).map((entry) => entry.key),
      ).toEqual([]);
    },
    ALL_REALMS_TIMEOUT_MS,
  );

  it('gives every allowlist entry a card and a note, once', () => {
    const keys = KNOWN_FINDINGS.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of KNOWN_FINDINGS) {
      expect(entry.card).toMatch(/^https:\/\/trello\.com\/c\/\w+$/);
      expect(entry.note.length).toBeGreaterThan(20);
    }
  });
});
