<script lang="ts">
	import EventCard from '$lib/components/EventCard.svelte';
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();
</script>

<svelte:head><title>Events · {SITE_NAME}</title></svelte:head>

<div class="flex items-center justify-between">
	<h1 class="text-2xl font-semibold tracking-tight">Events</h1>
	{#if data.canCreate}
		<a href="/events/new" class="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-700">New event</a>
	{/if}
</div>

{#if data.drafts.length > 0}
	<section class="mt-6">
		<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Your drafts</h2>
		<div class="mt-3 grid gap-3 sm:grid-cols-2">
			{#each data.drafts as e (e.id)}<EventCard event={e} goingCount={e.going_count} />{/each}
		</div>
	</section>
{/if}

<section class="mt-6">
	<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Upcoming</h2>
	{#if data.upcoming.length === 0}
		<p class="mt-2 text-sm text-stone-400">Nothing on the calendar yet.</p>
	{:else}
		<div class="mt-3 grid gap-3 sm:grid-cols-2">
			{#each data.upcoming as e (e.id)}<EventCard event={e} goingCount={e.going_count} />{/each}
		</div>
	{/if}
</section>

{#if data.past.length > 0}
	<section class="mt-8">
		<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Past</h2>
		<div class="mt-3 grid gap-3 opacity-75 sm:grid-cols-2">
			{#each data.past as e (e.id)}<EventCard event={e} goingCount={e.going_count} />{/each}
		</div>
	</section>
{/if}
