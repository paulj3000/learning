/**
 * LAI-14 cross-realm validation: the NAV-ENGINE-01 graph validator (`validateNavigationScene`,
 * #302) over every server-built realm, which #302's own test (source manifests only) does not
 * reach. Per realm and band it checks that the spawn and every checkpoint stand on walkable
 * ground and that every required interaction and adventure step has a walking route (no jump)
 * from the spawn, in the start or the progressed world state (`navigationScene.ts`).
 *
 * Findings that exist today are in {@link KNOWN_FINDINGS}, each with its card and a note. A real
 * defect has its own card; a finding the flat-ground validator cannot judge points at ENG-V1-00
 * until the engine owner (LAI-11) raises the validator card. Recorded 2026-12-12 against #302's
 * head `e17ce289` (main `8c888709`).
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
/** ENG-V1-00, until LAI-11 raises the validator card for stairs, rides and solid targets. */
const ENG_V1_00 = 'https://trello.com/c/m0zje5c0';

type FindingKind = 'defect' | 'raised' | 'optional' | 'target-model';

interface KnownFinding {
  key: string;
  card: string;
  /** `defect`: a real fault. The others are what the flat-ground validator cannot judge. */
  kind: FindingKind;
  note: string;
}

const RAISED =
  'On a raised surface reached by authored stairs or a ramp; the validator is flat-ground ' +
  '(0.25 m step) and cannot climb them, so it reports the target unreachable.';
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

const NORTH_POLE = (band: string): KnownFinding[] => {
  const scene = `north-pole-village@${band}`;
  const region = 'north-pole-village';
  return [
    ...entries(
      scene,
      region,
      'target-model',
      ['puzzle:np-landmark-cottage'],
      'Look target at the cottage centre with the 2.5 m approach range; the 6 x 5 m solid ' +
        'footprint keeps the centre over 3 m from free ground. The runtime ray (4 m to the ' +
        'mesh) reaches the wall, so the child can look at it.',
    ),
    ...entries(
      scene,
      region,
      'raised',
      [
        'pickup:np-fragment-workshop', // crate shelf, np-stair-shelf
        'pickup:np-fragment-gingerbread', // gingerbread roof, np-ramp-ginger
        'puzzle:np-summit-weather-station', // mountain tiers, np-mt-s1..s4
        'pickup:np-fragment-mountain',
        'chest:np-mountain-lever-1',
        'chest:np-mountain-lever-2',
        'puzzle:np-socket-village', // observatory terrace, np-stair-obs
        'puzzle:np-socket-workshop',
        'puzzle:np-socket-forest',
        'puzzle:np-socket-lake',
        'puzzle:np-socket-stables',
        'puzzle:np-socket-gingerbread',
        'puzzle:np-socket-mountain',
        'puzzle:np-obs-final-console',
      ],
      RAISED,
    ),
    ...entries(
      scene,
      region,
      'optional',
      ['pickup:np-snowflake-08', 'pickup:np-snowflake-09', 'pickup:np-snowflake-10'],
      `${OPTIONAL} (Snowflakes on the mountain tiers, also stair-reached.)`,
    ),
  ];
};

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
    'raised',
    [
      'pickup:fh-shard-caverns', // cavern ledge, fh-cavern-step stairs
      'puzzle:fh-rock-sample-a', // summit plateau, fh-summit-up stairs
      'puzzle:fh-rock-sample-b',
      'puzzle:fh-rock-sample-c',
      'puzzle:fh-island-step-a',
      'puzzle:fh-island-step-b',
      'puzzle:fh-island-step-c',
      'puzzle:fh-island-step-d',
      'puzzle:fh-island-step-e',
    ],
    RAISED,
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
    'raised',
    ['puzzle:cc-pad-a', 'puzzle:cc-pad-b', 'puzzle:cc-pad-c'],
    `${RAISED} (The waterfall ledge, cc-ravine-up stairs.)`,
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
  ...NORTH_POLE('SPROUT'),
  ...NORTH_POLE('PATHFINDER'),
  ...NORTH_POLE('EXPLORER'),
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
