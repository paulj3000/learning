<script lang="ts">
  import { CATEGORY_LABELS, type StatusCategory } from './status';

  let { status, category }: { status: string; category: StatusCategory } = $props();
</script>

<span class="badge cat-{category}" title={CATEGORY_LABELS[category]}>{status}</span>
