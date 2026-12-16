import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * LAI-ADV-LIFECYCLE-01b guard: every adventure goes through the entry gate
 * (`features/adventures/lifecycle/AdventureEntryGate`). Nothing outside the gate may start,
 * resume or replay an adventure session on the server, so a new adventure inherits the
 * Continue / Start Over / Play Again choice with no wiring of its own.
 *
 * Two layers enforce it:
 * - at runtime, the shared session hooks (`useAdventureSession`, `useDjangoAdventureSession`) play
 *   only the attempt the gate granted (`AdventureEntryContext`), apart from a co-op join;
 * - here, a scan of every non-test source for the calls that start a session. A new call outside
 *   the allowlist fails this test: route it through the gate (`adventureEntryHref` to the Adventure
 *   page, or wrap the player in `AdventureEntryGate`) instead of adding it to the list.
 */
const SRC = join(__dirname, '..');

function sources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

interface StartCall {
  name: string;
  pattern: RegExp;
  /** Where the call may appear, and why. */
  allowed: Record<string, string>;
}

const START_CALLS: StartCall[] = [
  {
    // POST children/<id>/adventures/<slug>/session/: resumes ACTIVE, or silently starts a new attempt.
    name: 'resumeOrStartSession',
    pattern: /\bresumeOrStartSession\b/,
    allowed: {
      'features/adventures/api.ts': 'its definition',
      'features/adventures/useAdventureSession.ts':
        'the co-op join only (a sibling joins the shared session; agreed with LAI-09)',
      'features/writing-room/WritingRoomActivity.tsx':
        'the Writing Room creates its session only when the child saves a finished story; there is never an attempt to continue (flagged to the manager as a product decision)',
    },
  },
  {
    // POST children/<id>/content/adventures/<slug>/start/ (the Django step runner's start).
    name: 'the step runner start route',
    pattern: /content\/adventures\/[^'"`]*\/start\//,
    allowed: { 'api/play/stepRunnerApi.ts': 'its definition, never called by the runner' },
  },
  {
    // A launch point starting a session: only the check (`validateOnly`) may be sent from here.
    name: 'a launch point start',
    pattern: /\bstartLaunchPoint\b/,
    allowed: {},
  },
  {
    // The new entry decisions themselves: only the gate makes them.
    name: 'an entry decision',
    pattern: /\.decide\s*\(\s*adventureSlug/,
    allowed: { 'features/adventures/lifecycle/useAdventureEntryGate.ts': 'the gate' },
  },
];

/** A `.start(` on a step runner API object (the runner opens a granted attempt with `getStep`). */
const STEP_RUNNER_START = /\bapi\s*\.start\s*\(\s*adventureSlug/;

/**
 * A file's code without its imports and comments, so a use is found whether the function is
 * called or handed on as a value (`startSession: resumeOrStartSession`), and an import or a
 * comment that names it is not a use.
 */
function code(path: string): string {
  return readFileSync(join(SRC, path), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/^\s*import\s[\s\S]*?from\s*['"][^'"]+['"];?/gm, '')
    .replace(/^\s*export\s*\{[^}]*\}\s*from\s*['"][^'"]+['"];?/gm, '');
}

function offenders(call: StartCall, files: string[]): string[] {
  return files
    .filter((path) => call.pattern.test(code(path)))
    .filter((path) => !(path in call.allowed));
}

describe('every adventure goes through the entry gate (LAI-ADV-LIFECYCLE-01b)', () => {
  const files = sources(SRC).map((path) => relative(SRC, path));

  it.each(START_CALLS.map((call) => [call.name, call] as const))(
    'nothing outside the allowlist calls %s',
    (_name, call) => {
      expect(offenders(call, files)).toEqual([]);
    },
  );

  it('no source starts a session through a step runner object', () => {
    const found = files.filter((path) =>
      STEP_RUNNER_START.test(readFileSync(join(SRC, path), 'utf8')),
    );
    expect(found).toEqual([]);
  });

  it('the only launch-point request is the check, which opens no session', () => {
    const playApi = code('api/play/playApi.ts');
    expect(playApi).toMatch(/launch-points\/\$\{[^}]+\}\/start\//);
    expect(playApi).toMatch(/\{ validateOnly: true \}/);
    expect(code('features/region-play/useAdventureLaunch.ts')).toMatch(/checkLaunchPoint\(/);
  });

  it('every allowlisted file still exists and still needs its exception', () => {
    for (const call of START_CALLS) {
      for (const path of Object.keys(call.allowed)) {
        expect(files, `${call.name}: ${path}`).toContain(path);
        expect(call.pattern.test(code(path)), `${call.name}: ${path}`).toBe(true);
      }
    }
  });

  it('the scan sees the launch paths it guards, and catches a bypass', () => {
    expect(files).toContain('features/island-map/three/runtime/WorldActionPanel.tsx');
    expect(files).toContain('features/island-map/PirateBuilderBayWorldView.tsx');
    expect(files).toContain('features/story/StoryChapterRunner.tsx');
    const [resume] = START_CALLS;
    expect(resume!.pattern.test('await resumeOrStartSession(childId, definition);')).toBe(true);
    expect(resume!.pattern.test('navigate(adventureEntryHref(childId, target));')).toBe(false);
    // Handing the start function on as a value is a use too; importing or naming it is not.
    expect(resume!.pattern.test('const deps = { startSession: resumeOrStartSession };')).toBe(true);
    expect(code('features/island-map/three/runtime/WorldActionPanel.tsx')).not.toMatch(
      /resumeOrStartSession/,
    );
    expect(STEP_RUNNER_START.test('api.start(adventureSlug, controller.signal)')).toBe(true);
    expect(START_CALLS[1]!.pattern.test('`${child}content/adventures/${slug}/start/`')).toBe(true);
  });

  it('the places that play an adventure inline are wrapped in the gate', () => {
    for (const path of [
      'routes/AdventurePage.tsx',
      'features/story/StoryChapterRunner.tsx',
      'features/island-map/three/extensions/castleTale/CastleTaleCompanion.tsx',
    ]) {
      expect(readFileSync(join(SRC, path), 'utf8'), path).toMatch(/<AdventureEntryGate\b/);
    }
  });

  it('the shared session hooks play only a granted attempt', () => {
    for (const path of [
      'features/adventures/useAdventureSession.ts',
      'features/adventures/useDjangoAdventureSession.ts',
    ]) {
      expect(readFileSync(join(SRC, path), 'utf8'), path).toMatch(/useAdventureEntryFor\(/);
    }
  });

  it('the Home dashboard opens a featured catalog Adventure only through the entry gate (AP-05)', () => {
    expect(files).toContain('features/child-home/featured.ts');
    expect(files).toContain('features/child-home/ChildHomeDashboard.tsx');
    const featured = code('features/child-home/featured.ts');
    // The adventure kinds link through `adventureEntryHref`, with Django's Place slug.
    expect(featured).toMatch(
      /adventureEntryHref\(childId, \{\s*locationSlug: featured\.adventure\.locationSlug,\s*templateSlug: featured\.adventure\.adventureId,/,
    );
    for (const path of [
      'features/child-home/featured.ts',
      'features/child-home/ChildHomeDashboard.tsx',
    ]) {
      const source = code(path);
      // No session call, no hand-written adventure route, no URL of its own.
      expect(source, path).not.toMatch(/resumeOrStartSession|startLaunchPoint|\.decide\s*\(/);
      expect(source, path).not.toMatch(/adventures\/[^'"`\n]*\/(session|entry|start)\//);
    }
    // The card's URL comes from the Navigation Engine only (the dashboard's other links are not
    // adventures).
    expect(featured).not.toMatch(/['"`]\/island\//);
  });
});
