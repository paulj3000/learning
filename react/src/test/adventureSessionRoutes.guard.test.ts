import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * LAI-ADV-LIFECYCLE-01d (LAI-15) guard: a new adventure or entry route inherits the lifecycle.
 *
 * The entry gate (LAI-ADV-LIFECYCLE-01b) is only as strong as the number of ways a client can
 * reach a server route that opens an adventure session. This pins that number. Each such route
 * is spelled in exactly one API module, and the step runner's API object, the only one with a
 * `start` method, is built only by the shared session hook. A new component that tries to open a
 * session by itself must either hand-write one of these routes or build its own runner, and both
 * fail here. The fix is to go through the gate, not to extend the allowlist.
 *
 * This complements the gate's own guard (`adventureEntryGate.guard.test.ts`), which finds the
 * call sites of the named start functions.
 */
const SRC = join(__dirname, '..');

function sources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Code only: comments removed, so documentation that names a route is not a use. */
function code(path: string): string {
  return readFileSync(join(SRC, path), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

interface Rule {
  what: string;
  pattern: RegExp;
  /** The only files where it may appear. */
  only: string[];
}

const RULES: Rule[] = [
  {
    what: 'the classic session route (resumes ACTIVE or silently starts an attempt)',
    pattern: /adventures\/[^'"`\n]*\/session\//,
    only: ['features/adventures/api.ts'],
  },
  {
    what: "the step runner's start route",
    pattern: /content\/adventures\/[^'"`\n]*\/start\//,
    only: ['api/play/stepRunnerApi.ts'],
  },
  {
    what: 'the region launch-point start route',
    pattern: /launch-points\/[^'"`\n]*\/start\//,
    only: ['api/play/playApi.ts'],
  },
  {
    what: 'the lifecycle entry route (LAI-ADV-LIFECYCLE-01a/01b)',
    pattern: /adventures\/[^'"`\n]*\/entry\//,
    only: ['features/adventures/lifecycle/entryApi.ts'],
  },
  {
    what: 'building a step runner API (it has `start`)',
    pattern: /\b(createStepRunnerApi|stepRunnerApiFor)\s*\(/,
    only: ['api/play/stepRunnerApi.ts', 'features/adventures/useDjangoAdventureSession.ts'],
  },
];

describe('adventure session routes are reached only through their API modules (LAI-15)', () => {
  const files = sources(SRC).map((path) => relative(SRC, path).split('\\').join('/'));
  const texts = new Map(files.map((path) => [path, code(path)]));

  it.each(RULES.map((rule) => [rule.what, rule] as const))('%s', (_what, rule) => {
    const found = files.filter((path) => rule.pattern.test(texts.get(path)!));
    expect(found.filter((path) => !rule.only.includes(path))).toEqual([]);
  });

  it('catches the bypasses it exists for', () => {
    const [classic, start, launch, entry, runner] = RULES;
    expect(classic!.pattern.test('`adventures/${slug}/session/`')).toBe(true);
    expect(classic!.pattern.test('`regions/${id}/session/`')).toBe(false);
    expect(start!.pattern.test('`${child}content/adventures/${slug}/start/`')).toBe(true);
    expect(launch!.pattern.test('`regions/${r}/launch-points/${l}/start/`')).toBe(true);
    expect(entry!.pattern.test('`adventures/${slug}/entry/`')).toBe(true);
    expect(runner!.pattern.test('const r = stepRunnerApiFor(childId); r.start(slug);')).toBe(true);
    expect(runner!.pattern.test('createStepRunnerApi(client, childId).start(slug)')).toBe(true);
  });

  it('still sees the modules it pins', () => {
    for (const rule of RULES) {
      for (const path of rule.only) {
        if (path.startsWith('features/adventures/lifecycle/') && !files.includes(path)) continue;
        expect(files, path).toContain(path);
      }
    }
  });
});
