// Pure data layer: parse and normalize the orchestrator's status index.
// Everything here is UI-free so it can be unit tested in Node.

export type StatusCategory = 'active' | 'queued' | 'review' | 'blocked' | 'done' | 'unknown';

export interface HistoryEntry {
  at: string | null;
  status: string;
  note: string | null;
}

export interface Ticket {
  id: string;
  title: string | null;
  status: string;
  category: StatusCategory;
  agent: string | null;
  branch: string | null;
  worktree: string | null;
  baselineSha: string | null;
  commit: string | null;
  prUrl: string | null;
  trelloUrl: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  summary: string | null;
  detailPath: string | null;
  history: HistoryEntry[];
  /** Every field the orchestrator sent, for the detail view. */
  raw: Record<string, unknown>;
}

export interface StatusIndex {
  generatedAt: string | null;
  source: string | null;
  tickets: Ticket[];
  /** Entries that were skipped because they had no usable id. */
  skipped: number;
}

export const CATEGORY_LABELS: Record<StatusCategory, string> = {
  active: 'In progress',
  queued: 'Queued',
  review: 'Needs review',
  blocked: 'Blocked',
  done: 'Done',
  unknown: 'Other',
};

export const CATEGORY_ORDER: StatusCategory[] = [
  'blocked',
  'review',
  'active',
  'queued',
  'done',
  'unknown',
];

// Status words come from the orchestrator, the review-service proposal
// (docs/engineering/wsl-integration-review-service-proposal.md) and the Trello lists.
// Unknown words still display verbatim; they only fall into the "Other" colour.
const CATEGORY_WORDS: Record<Exclude<StatusCategory, 'unknown'>, string[]> = {
  active: [
    'RUNNING', 'IN_PROGRESS', 'DISPATCHED', 'STARTED', 'WORKING', 'LEASED',
    'SNAPSHOTTED', 'TESTING', 'TESTED', 'REVIEWING', 'REVIEWED', 'IMPLEMENTING',
  ],
  queued: ['QUEUED', 'PENDING', 'READY', 'READY_FOR_DEVELOPMENT', 'WAITING', 'SCHEDULED', 'TODO', 'BACKLOG'],
  review: [
    'REVIEW', 'IN_REVIEW', 'PUBLISHED', 'AWAITING_OWNER', 'NEEDS_REVIEW',
    'DEVELOPMENT_COMPLETE', 'DEV_COMPLETE', 'INTEGRATION_COMPLETE', 'READY_TO_MERGE', 'PR_OPEN',
  ],
  blocked: [
    'BLOCKED', 'HELD', 'FAILED', 'FAILURE', 'ERROR', 'INTERRUPTED', 'PARTIAL',
    'LAUNCH_FAILED', 'TIMEOUT', 'TIMED_OUT', 'CANCELLED', 'CANCELED', 'STALE',
  ],
  done: [
    'DONE', 'COMPLETE', 'COMPLETED', 'RELEASED', 'MERGED', 'IMPLEMENTED',
    'ALREADY_SATISFIED', 'OWNER_ACCEPTED', 'SUCCESS', 'SUCCEEDED', 'CLOSED',
  ],
};

const WORD_TO_CATEGORY = new Map<string, StatusCategory>();
for (const [category, words] of Object.entries(CATEGORY_WORDS)) {
  for (const word of words) WORD_TO_CATEGORY.set(word, category as StatusCategory);
}

export function normalizeStatusWord(status: string): string {
  return status.trim().toUpperCase().replace(/[\s-]+/g, '_');
}

export function categorize(status: string): StatusCategory {
  const word = normalizeStatusWord(status);
  const exact = WORD_TO_CATEGORY.get(word);
  if (exact) return exact;
  // "interrupted (restart hold)" or "BLOCKED: waiting on owner" -> use the leading word.
  const lead = word.split(/[^A-Z]+/).find((part) => part.length > 0);
  return (lead && WORD_TO_CATEGORY.get(lead)) || 'unknown';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** First non-empty string (or number, as text) among the given keys. */
function pick(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return null;
}

/** Only http(s) links are rendered, so a status file can never inject javascript: URLs. */
export function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Detail files must be relative paths inside the status folder: no scheme, no
 * leading slash, no "..". This keeps the dashboard fetching only its own bucket.
 */
export function safeRelativePath(value: string | null): string | null {
  if (!value) return null;
  const path = value.replace(/\\/g, '/');
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('/') || path.startsWith('//')) return null;
  if (path.split('/').some((segment) => segment === '..')) return null;
  return path.replace(/^\.\//, '');
}

function parseHistory(value: unknown): HistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: HistoryEntry[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const status = pick(item, 'status', 'state', 'kind', 'event');
    if (!status) continue;
    entries.push({
      at: pick(item, 'at', 'timestamp', 'time', 'updated_at'),
      status,
      note: pick(item, 'note', 'detail', 'message', 'summary'),
    });
  }
  return entries;
}

export function parseTicket(value: unknown): Ticket | null {
  if (!isRecord(value)) return null;
  const id = pick(value, 'id', 'ticket', 'ticket_id', 'card', 'key');
  if (!id) return null;
  const status = pick(value, 'status', 'state', 'job_state') ?? 'UNKNOWN';
  return {
    id,
    title: pick(value, 'title', 'name', 'card_name', 'summary_title'),
    status,
    category: categorize(status),
    agent: pick(value, 'agent', 'worker', 'assignee'),
    branch: pick(value, 'branch'),
    worktree: pick(value, 'worktree'),
    baselineSha: pick(value, 'baseline_sha', 'baseline', 'base_sha'),
    commit: pick(value, 'commit', 'head_sha', 'sha'),
    prUrl: safeHttpUrl(pick(value, 'pr_url', 'pr', 'pull_request')),
    trelloUrl: safeHttpUrl(pick(value, 'trello_url', 'card_url', 'url')),
    startedAt: pick(value, 'started_at', 'created_at', 'created', 'dispatched_at'),
    updatedAt: pick(value, 'updated_at', 'updated', 'last_update', 'timestamp'),
    summary: pick(value, 'summary', 'detail', 'job_detail', 'message', 'note'),
    detailPath: safeRelativePath(pick(value, 'detail_path', 'file', 'report', 'report_path', 'log')),
    history: parseHistory(value.history ?? value.events),
    raw: value,
  };
}

/** Accepts `{ tickets: [...] }`, `{ jobs: [...] }`, a bare array, or an object keyed by ticket id. */
export function parseIndex(value: unknown): StatusIndex {
  let entries: unknown[] = [];
  let meta: Record<string, unknown> = {};

  if (Array.isArray(value)) {
    entries = value;
  } else if (isRecord(value)) {
    meta = value;
    const list = value.tickets ?? value.jobs ?? value.items ?? value.cards;
    if (Array.isArray(list)) {
      entries = list;
    } else if (isRecord(list)) {
      entries = Object.entries(list).map(([id, item]) => (isRecord(item) ? { id, ...item } : item));
    }
  } else {
    throw new Error('The status index is not a JSON object or array.');
  }

  const tickets: Ticket[] = [];
  let skipped = 0;
  for (const entry of entries) {
    const ticket = parseTicket(entry);
    if (ticket) tickets.push(ticket);
    else skipped += 1;
  }

  return {
    generatedAt: pick(meta, 'generated_at', 'generatedAt', 'updated_at', 'timestamp'),
    source: pick(meta, 'source', 'generator'),
    tickets,
    skipped,
  };
}

export function toTime(value: string | null): number | null {
  if (!value) return null;
  // Accept epoch seconds or milliseconds as well as ISO strings.
  if (/^\d+(\.\d+)?$/.test(value)) {
    const n = Number(value);
    return n < 1e12 ? n * 1000 : n;
  }
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : t;
}

export function formatRelative(value: string | null, now: number): string {
  const t = toTime(value);
  if (t === null) return value ?? '';
  const seconds = Math.round((now - t) / 1000);
  const abs = Math.abs(seconds);
  const suffix = seconds >= 0 ? 'ago' : 'from now';
  if (abs < 45) return 'just now';
  if (abs < 3600) return `${Math.round(abs / 60)} min ${suffix}`;
  if (abs < 86400) return `${Math.round(abs / 3600)} h ${suffix}`;
  return `${Math.round(abs / 86400)} d ${suffix}`;
}

export function formatAbsolute(value: string | null): string {
  const t = toTime(value);
  return t === null ? (value ?? '') : new Date(t).toLocaleString();
}

/** An unfinished ticket that has not reported for longer than the threshold. */
export function isStale(ticket: Ticket, now: number, thresholdHours: number): boolean {
  if (ticket.category !== 'active' && ticket.category !== 'queued') return false;
  const t = toTime(ticket.updatedAt);
  return t !== null && now - t > thresholdHours * 3600 * 1000;
}

export type SortKey = 'updated' | 'id' | 'status';

/** Natural ticket-id comparison: LAI-99 before LAI-2201. */
export function compareIds(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function sortTickets(tickets: Ticket[], key: SortKey): Ticket[] {
  const copy = [...tickets];
  if (key === 'id') return copy.sort((a, b) => compareIds(a.id, b.id));
  if (key === 'status') {
    return copy.sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
        a.status.localeCompare(b.status) ||
        compareIds(a.id, b.id),
    );
  }
  return copy.sort((a, b) => (toTime(b.updatedAt) ?? -Infinity) - (toTime(a.updatedAt) ?? -Infinity) || compareIds(a.id, b.id));
}

export function filterTickets(tickets: Ticket[], query: string, categories: ReadonlySet<StatusCategory>): Ticket[] {
  const q = query.trim().toLowerCase();
  return tickets.filter((ticket) => {
    if (categories.size > 0 && !categories.has(ticket.category)) return false;
    if (!q) return true;
    return [ticket.id, ticket.title, ticket.status, ticket.agent, ticket.branch, ticket.summary]
      .some((field) => field?.toLowerCase().includes(q));
  });
}

export function countByCategory(tickets: Ticket[]): Record<StatusCategory, number> {
  const counts: Record<StatusCategory, number> = { active: 0, queued: 0, review: 0, blocked: 0, done: 0, unknown: 0 };
  for (const ticket of tickets) counts[ticket.category] += 1;
  return counts;
}

/** Resolve a detail file against the index URL, so the bucket layout stays relative. */
export function resolveDetailUrl(indexUrl: string, detailPath: string, base: string): string {
  return new URL(detailPath, new URL(indexUrl, base)).href;
}
