import { describe, expect, it } from 'vitest';
import {
  categorize,
  compareIds,
  filterTickets,
  formatRelative,
  isStale,
  parseIndex,
  parseTicket,
  resolveDetailUrl,
  safeHttpUrl,
  safeRelativePath,
  sortTickets,
} from './status';

describe('categorize', () => {
  it.each([
    ['RUNNING', 'active'],
    ['in progress', 'active'],
    ['QUEUED', 'queued'],
    ['REVIEW', 'review'],
    ['Development Complete', 'review'],
    ['AWAITING_OWNER', 'review'],
    ['HELD', 'blocked'],
    ['interrupted (restart hold)', 'blocked'],
    ['BLOCKED: waiting on owner', 'blocked'],
    ['RELEASED', 'done'],
    ['ALREADY_SATISFIED', 'done'],
    ['something-new', 'unknown'],
  ])('%s -> %s', (status, expected) => {
    expect(categorize(status)).toBe(expected);
  });
});

describe('parseIndex', () => {
  it('reads the documented { tickets: [] } shape', () => {
    const index = parseIndex({
      generated_at: '2026-12-06T00:00:00Z',
      source: 'orchestrator',
      tickets: [{ id: 'LAI-1', status: 'RUNNING', detail_path: 'tickets/LAI-1.json' }],
    });
    expect(index.generatedAt).toBe('2026-12-06T00:00:00Z');
    expect(index.source).toBe('orchestrator');
    expect(index.tickets).toHaveLength(1);
    expect(index.tickets[0]).toMatchObject({ id: 'LAI-1', category: 'active', detailPath: 'tickets/LAI-1.json' });
  });

  it('accepts a bare array, a jobs list, and an object keyed by ticket id', () => {
    expect(parseIndex([{ card: 'A', state: 'DONE' }]).tickets[0]).toMatchObject({ id: 'A', status: 'DONE' });
    expect(parseIndex({ jobs: [{ ticket: 'B' }] }).tickets[0]).toMatchObject({ id: 'B', status: 'UNKNOWN' });
    expect(parseIndex({ tickets: { C: { status: 'QUEUED' } } }).tickets[0]).toMatchObject({ id: 'C', category: 'queued' });
  });

  it('skips entries without an id and rejects non-JSON-object input', () => {
    expect(parseIndex({ tickets: [{ status: 'RUNNING' }, 'x', { id: 'D' }] })).toMatchObject({ skipped: 2 });
    expect(() => parseIndex('nope')).toThrow();
  });

  it('parses history and ignores malformed entries', () => {
    const ticket = parseTicket({ id: 'E', history: [{ at: 't1', status: 'QUEUED' }, { note: 'no status' }, 5] });
    expect(ticket?.history).toEqual([{ at: 't1', status: 'QUEUED', note: null }]);
  });
});

describe('link safety', () => {
  it('only allows http(s) links', () => {
    expect(safeHttpUrl('https://github.com/x/y/pull/1')).toBe('https://github.com/x/y/pull/1');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('not a url')).toBeNull();
    expect(parseTicket({ id: 'F', pr_url: 'javascript:alert(1)' })?.prUrl).toBeNull();
  });

  it('only allows relative detail paths inside the status folder', () => {
    expect(safeRelativePath('tickets/LAI-1.md')).toBe('tickets/LAI-1.md');
    expect(safeRelativePath('./tickets/LAI-1.md')).toBe('tickets/LAI-1.md');
    expect(safeRelativePath('../secret.json')).toBeNull();
    expect(safeRelativePath('/etc/passwd')).toBeNull();
    expect(safeRelativePath('https://evil.example/x.json')).toBeNull();
    expect(safeRelativePath('//evil.example/x.json')).toBeNull();
  });

  it('resolves detail files next to the index', () => {
    expect(resolveDetailUrl('status/index.json', 'tickets/A.md', 'https://site.example/dash/')).toBe(
      'https://site.example/dash/status/tickets/A.md',
    );
  });
});

describe('sorting, filtering, staleness', () => {
  const tickets = parseIndex({
    tickets: [
      { id: 'LAI-99', status: 'DONE', updated_at: '2026-12-01T00:00:00Z' },
      { id: 'LAI-2201', status: 'BLOCKED', updated_at: '2026-12-03T00:00:00Z', agent: 'agent-2' },
      { id: 'LAI-100', status: 'RUNNING', updated_at: '2026-12-02T00:00:00Z' },
      { id: 'LAI-5', status: 'QUEUED' },
    ],
  }).tickets;

  it('sorts ids naturally', () => {
    expect(compareIds('LAI-99', 'LAI-2201')).toBeLessThan(0);
    expect(sortTickets(tickets, 'id').map((t) => t.id)).toEqual(['LAI-5', 'LAI-99', 'LAI-100', 'LAI-2201']);
  });

  it('sorts by newest update with undated tickets last', () => {
    expect(sortTickets(tickets, 'updated').map((t) => t.id)).toEqual(['LAI-2201', 'LAI-100', 'LAI-99', 'LAI-5']);
  });

  it('sorts by status with blocked first', () => {
    expect(sortTickets(tickets, 'status')[0]?.id).toBe('LAI-2201');
  });

  it('filters by text and category', () => {
    expect(filterTickets(tickets, 'agent-2', new Set()).map((t) => t.id)).toEqual(['LAI-2201']);
    expect(filterTickets(tickets, '', new Set(['active', 'queued'])).map((t) => t.id)).toEqual(['LAI-100', 'LAI-5']);
  });

  it('flags only unfinished tickets that stopped reporting', () => {
    const now = Date.parse('2026-12-04T12:00:00Z');
    const byId = Object.fromEntries(tickets.map((t) => [t.id, t]));
    expect(isStale(byId['LAI-100']!, now, 24)).toBe(true);
    expect(isStale(byId['LAI-99']!, now, 24)).toBe(false);
    expect(isStale(byId['LAI-5']!, now, 24)).toBe(false);
  });

  it('formats relative times, including epoch seconds', () => {
    const now = Date.parse('2026-12-06T01:00:00Z');
    expect(formatRelative('2026-12-06T00:30:00Z', now)).toBe('30 min ago');
    expect(formatRelative(String(Date.parse('2026-12-05T23:00:00Z') / 1000), now)).toBe('2 h ago');
    expect(formatRelative(null, now)).toBe('');
  });
});
