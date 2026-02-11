<script lang="ts">
	import { fmtDateTime } from '$lib/format';
	import type { EventRow } from '$lib/server/events';

	let { event, goingCount = 0 }: { event: EventRow; goingCount?: number } = $props();
</script>

<a
	href="/events/{event.slug}"
	class="block rounded-xl border border-stone-200 bg-white p-4 transition hover:border-stone-300 hover:shadow-sm"
>
	<div class="flex items-start justify-between gap-3">
		<h3 class="font-semibold text-stone-900">{event.title}</h3>
		{#if event.status === 'cancelled'}
			<span class="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Cancelled</span>
		{:else if event.status === 'draft'}
			<span class="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-500">Draft</span>
		{/if}
	</div>
	<div class="mt-1 text-sm text-stone-600">{fmtDateTime(event.starts_at)}</div>
	{#if event.location}
		<div class="text-sm text-stone-500">📍 {event.location}</div>
	{/if}
	{#if event.status === 'published' && goingCount > 0}
		<div class="mt-2 text-xs text-stone-500">{goingCount} going</div>
	{/if}
</a>
