<script lang="ts">
  import { onMount } from 'svelte';
  import TicketDetail from './lib/TicketDetail.svelte';
  import StatusBadge from './lib/StatusBadge.svelte';
  import {
    CATEGORY_LABELS,
    CATEGORY_ORDER,
    countByCategory,
    filterTickets,
    formatAbsolute,
    formatRelative,
    isStale,
    parseIndex,
    sortTickets,
    type SortKey,
    type StatusCategory,
    type StatusIndex,
  } from './lib/status';

  const REFRESH_SECONDS = 60;
  const STALE_HOURS = Number(import.meta.env.VITE_STALE_HOURS ?? 24) || 24;

  // Where the orchestrator writes its index. The build-time variable may point at another
  // bucket; the ?index= override is limited to this site's own origin.
  function resolveIndexUrl(): string {
    const fallback = import.meta.env.VITE_STATUS_INDEX_URL || 'status/index.json';
    const override = new URLSearchParams(window.location.search).get('index');
    if (override) {
      try {
        const url = new URL(override, window.location.href);
        if (url.origin === window.location.origin) return url.href;
      } catch {
        /* ignore malformed override */
      }
    }
    return new URL(fallback, window.location.href).href;
  }

  const indexUrl = resolveIndexUrl();

  let data = $state<StatusIndex | null>(null);
  let error = $state<string | null>(null);
  let loading = $state(false);
  let lastFetched = $state<number | null>(null);
  let now = $state(Date.now());
  let autoRefresh = $state(true);

  let query = $state('');
  let sortKey = $state<SortKey>('updated');
  let selectedCategories = $state<StatusCategory[]>([]);
  let selectedId = $state<string | null>(null);

  const counts = $derived(data ? countByCategory(data.tickets) : null);
  const visible = $derived(
    data ? sortTickets(filterTickets(data.tickets, query, new Set(selectedCategories)), sortKey) : [],
  );
  const selected = $derived(data?.tickets.find((t) => t.id === selectedId) ?? null);

  async function load(): Promise<void> {
    loading = true;
    try {
      const response = await fetch(indexUrl, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(
          response.status === 403 || response.status === 404
            ? `No status index found at ${indexUrl} (HTTP ${response.status}). Has the orchestrator published yet?`
            : `Could not load the status index (HTTP ${response.status}).`,
        );
      }
      data = parseIndex(await response.json());
      error = null;
      lastFetched = Date.now();
    } catch (err) {
      error = err instanceof SyntaxError ? 'The status index is not valid JSON.' : (err as Error).message;
    } finally {
      loading = false;
    }
  }

  function readHash(): void {
    const match = /^#\/ticket\/(.+)$/.exec(window.location.hash);
    selectedId = match?.[1] ? decodeURIComponent(match[1]) : null;
  }

  function openTicket(id: string): void {
    window.location.hash = `#/ticket/${encodeURIComponent(id)}`;
  }

  function closeTicket(): void {
    history.pushState(null, '', window.location.pathname + window.location.search);
    selectedId = null;
  }

  function toggleCategory(category: StatusCategory): void {
    selectedCategories = selectedCategories.includes(category)
      ? selectedCategories.filter((c) => c !== category)
      : [...selectedCategories, category];
  }

  onMount(() => {
    readHash();
    void load();
    const tick = setInterval(() => {
      now = Date.now();
      if (autoRefresh && document.visibilityState === 'visible' && lastFetched && now - lastFetched >= REFRESH_SECONDS * 1000) {
        void load();
      }
    }, 5000);
    window.addEventListener('hashchange', readHash);
    return () => {
      clearInterval(tick);
      window.removeEventListener('hashchange', readHash);
    };
  });
</script>

<header class="topbar">
  <div>
    <h1>Ticket status</h1>
    <p class="meta">
      {#if data?.generatedAt}
        Published {formatRelative(data.generatedAt, now)}
        <span class="muted">({formatAbsolute(data.generatedAt)})</span>
      {:else if lastFetched}
        Loaded {formatRelative(new Date(lastFetched).toISOString(), now)}
      {:else}
        Loading…
      {/if}
      {#if data?.source}<span class="muted"> · {data.source}</span>{/if}
    </p>
  </div>
  <div class="actions">
    <label class="toggle">
      <input type="checkbox" bind:checked={autoRefresh} />
      Auto-refresh ({REFRESH_SECONDS}s)
    </label>
    <button type="button" onclick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
  </div>
</header>

<main>
  {#if error}
    <div class="banner error" role="alert">
      {error}
      {#if data}<span> Showing the last loaded data.</span>{/if}
    </div>
  {/if}

  {#if selected}
    <TicketDetail ticket={selected} {indexUrl} {now} onclose={closeTicket} />
  {:else if selectedId && data}
    <div class="banner">Ticket <code>{selectedId}</code> is not in the current index. <button type="button" class="link" onclick={closeTicket}>Back to all tickets</button></div>
  {/if}

  {#if data && counts && !selected}
    <section class="summary" aria-label="Status summary">
      <button
        type="button"
        class="card all"
        aria-pressed={selectedCategories.length === 0}
        onclick={() => (selectedCategories = [])}
      >
        <span class="count">{data.tickets.length}</span>
        <span class="label">All tickets</span>
      </button>
      {#each CATEGORY_ORDER as category (category)}
        {#if counts[category] > 0 || category !== 'unknown'}
          <button
            type="button"
            class="card cat-{category}"
            aria-pressed={selectedCategories.includes(category)}
            onclick={() => toggleCategory(category)}
          >
            <span class="count">{counts[category]}</span>
            <span class="label">{CATEGORY_LABELS[category]}</span>
          </button>
        {/if}
      {/each}
    </section>

    <section class="controls">
      <label class="search">
        <span class="visually-hidden">Search tickets</span>
        <input type="search" placeholder="Search id, title, agent, branch…" bind:value={query} />
      </label>
      <label>
        Sort by
        <select bind:value={sortKey}>
          <option value="updated">Last update</option>
          <option value="status">Status</option>
          <option value="id">Ticket id</option>
        </select>
      </label>
    </section>

    {#if data.tickets.length === 0}
      <p class="empty">The index has no tickets yet.</p>
    {:else if visible.length === 0}
      <p class="empty">No tickets match the current filters.</p>
    {:else}
      <div class="table-wrap">
        <table>
          <caption class="visually-hidden">{visible.length} of {data.tickets.length} tickets</caption>
          <thead>
            <tr>
              <th scope="col">Ticket</th>
              <th scope="col">Status</th>
              <th scope="col">Agent</th>
              <th scope="col">Branch</th>
              <th scope="col">Updated</th>
              <th scope="col">Summary</th>
            </tr>
          </thead>
          <tbody>
            {#each visible as ticket (ticket.id)}
              <tr>
                <th scope="row">
                  <button type="button" class="link id" onclick={() => openTicket(ticket.id)}>{ticket.id}</button>
                  {#if ticket.title}<div class="title">{ticket.title}</div>{/if}
                </th>
                <td>
                  <StatusBadge status={ticket.status} category={ticket.category} />
                  {#if isStale(ticket, now, STALE_HOURS)}<span class="stale" title="No update for over {STALE_HOURS} h">stale</span>{/if}
                </td>
                <td>{ticket.agent ?? ''}</td>
                <td><code class="branch">{ticket.branch ?? ''}</code></td>
                <td title={formatAbsolute(ticket.updatedAt)}>{formatRelative(ticket.updatedAt, now)}</td>
                <td class="summary-cell">{ticket.summary ?? ''}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if data.skipped > 0}
        <p class="muted small">{data.skipped} index entr{data.skipped === 1 ? 'y was' : 'ies were'} skipped (no ticket id).</p>
      {/if}
    {/if}
  {:else if !data && !error}
    <p class="empty">Loading ticket statuses…</p>
  {/if}
</main>
