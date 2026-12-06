<script lang="ts">
  import StatusBadge from './StatusBadge.svelte';
  import { categorize, formatAbsolute, formatRelative, resolveDetailUrl, type Ticket } from './status';

  let {
    ticket,
    indexUrl,
    now,
    onclose,
  }: { ticket: Ticket; indexUrl: string; now: number; onclose: () => void } = $props();

  type Detail = { kind: 'json'; value: unknown } | { kind: 'text'; value: string };

  let detail = $state<Detail | null>(null);
  let detailError = $state<string | null>(null);
  let detailLoading = $state(false);

  const fields = $derived(
    (
      [
        ['Title', ticket.title],
        ['Agent', ticket.agent],
        ['Branch', ticket.branch],
        ['Worktree', ticket.worktree],
        ['Baseline SHA', ticket.baselineSha],
        ['Commit', ticket.commit],
        ['Started', ticket.startedAt ? formatAbsolute(ticket.startedAt) : null],
        ['Updated', ticket.updatedAt ? `${formatAbsolute(ticket.updatedAt)} (${formatRelative(ticket.updatedAt, now)})` : null],
      ] as const
    ).filter(([, value]) => value),
  );

  async function loadDetail(path: string): Promise<void> {
    detailLoading = true;
    detail = null;
    detailError = null;
    try {
      const url = resolveDetailUrl(indexUrl, path, window.location.href);
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status}).`);
      const text = await response.text();
      const looksJson = path.toLowerCase().endsWith('.json') || (response.headers.get('content-type') ?? '').includes('json');
      if (looksJson) {
        try {
          detail = { kind: 'json', value: JSON.parse(text) };
          return;
        } catch {
          /* fall through and show the raw text */
        }
      }
      detail = { kind: 'text', value: text };
    } catch (err) {
      detailError = (err as Error).message;
    } finally {
      detailLoading = false;
    }
  }

  $effect(() => {
    if (ticket.detailPath) void loadDetail(ticket.detailPath);
    else detail = null;
  });

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') onclose();
  }
</script>

<svelte:window onkeydown={onKeydown} />

<article class="detail" aria-labelledby="detail-heading">
  <div class="detail-head">
    <button type="button" class="link" onclick={onclose}>← All tickets</button>
    <h2 id="detail-heading">{ticket.id}</h2>
    <StatusBadge status={ticket.status} category={ticket.category} />
  </div>

  {#if ticket.summary}<p class="detail-summary">{ticket.summary}</p>{/if}

  <dl class="fields">
    {#each fields as [label, value] (label)}
      <dt>{label}</dt>
      <dd>{value}</dd>
    {/each}
    {#if ticket.prUrl}
      <dt>Pull request</dt>
      <dd><a href={ticket.prUrl} target="_blank" rel="noopener noreferrer">{ticket.prUrl}</a></dd>
    {/if}
    {#if ticket.trelloUrl}
      <dt>Trello</dt>
      <dd><a href={ticket.trelloUrl} target="_blank" rel="noopener noreferrer">{ticket.trelloUrl}</a></dd>
    {/if}
  </dl>

  {#if ticket.history.length > 0}
    <h3>History</h3>
    <ol class="history">
      {#each [...ticket.history].reverse() as entry, i (i)}
        <li>
          <StatusBadge status={entry.status} category={categorize(entry.status)} />
          {#if entry.at}<time datetime={entry.at} title={formatAbsolute(entry.at)}>{formatRelative(entry.at, now)}</time>{/if}
          {#if entry.note}<span class="note">{entry.note}</span>{/if}
        </li>
      {/each}
    </ol>
  {/if}

  {#if ticket.detailPath}
    <h3>Status file <code class="muted small">{ticket.detailPath}</code></h3>
    {#if detailLoading}
      <p class="muted">Loading…</p>
    {:else if detailError}
      <p class="banner error" role="alert">{detailError}</p>
    {:else if detail?.kind === 'json'}
      <pre class="doc">{JSON.stringify(detail.value, null, 2)}</pre>
    {:else if detail?.kind === 'text'}
      <pre class="doc">{detail.value}</pre>
    {/if}
  {/if}

  <details>
    <summary>Raw index entry</summary>
    <pre class="doc">{JSON.stringify(ticket.raw, null, 2)}</pre>
  </details>
</article>
