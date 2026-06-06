<script lang="ts">
	import EventCard from '$lib/components/EventCard.svelte';
	import { fmtDate, threadHref } from '$lib/format';
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();
</script>

<svelte:head><title>Home · {SITE_NAME}</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">{SITE_NAME}</h1>
<p class="mt-1 text-stone-500">What's happening on our street.</p>

<section class="mt-8">
	<div class="flex items-center justify-between">
		<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Upcoming events</h2>
		<a href="/events" class="text-sm text-stone-500 hover:text-stone-900">All events →</a>
	</div>
	{#if data.upcoming.length === 0}
		<p class="mt-2 text-sm text-stone-400">
			Nothing scheduled.{#if data.canCreate} <a href="/events/new" class="underline">Plan something →</a>{/if}
		</p>
	{:else}
		<div class="mt-3 grid gap-3 sm:grid-cols-2">
			{#each data.upcoming as e (e.id)}<EventCard event={e} />{/each}
		</div>
	{/if}
</section>

<section class="mt-10">
	<div class="flex items-center justify-between">
		<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Recent on the listserv</h2>
		<a href="/archive" class="text-sm text-stone-500 hover:text-stone-900">Search archive →</a>
	</div>
	{#if data.recent.length === 0}
		<p class="mt-2 text-sm text-stone-400">No messages archived yet.</p>
	{:else}
		<ul class="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
			{#each data.recent as m (m.id)}
				<li>
					<a href={threadHref(m.thread_id)} class="block px-4 py-3 hover:bg-stone-50">
						<div class="font-medium text-stone-800">{m.subject || '(no subject)'}</div>
						<div class="text-xs text-stone-500">{m.from_name ?? m.from_email} · {fmtDate(m.sent_at)}</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>
