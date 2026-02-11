<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { toLocalInput } from '$lib/format';
	import type { EventRow } from '$lib/server/events';

	let {
		action,
		submitLabel,
		event = null,
		error = null
	}: {
		action: string;
		submitLabel: string;
		event?: EventRow | null;
		error?: string | null;
	} = $props();

	// Initialize form fields once from the event prop (untracked: edits are local).
	const e0 = untrack(() => event);
	let title = $state(e0?.title ?? '');
	let location = $state(e0?.location ?? '');
	let status = $state(e0?.status === 'cancelled' ? 'published' : (e0?.status ?? 'published'));
	let description = $state(e0?.description_md ?? '');
	let startsLocal = $state(e0 ? toLocalInput(e0.starts_at) : '');
	let endsLocal = $state(e0?.ends_at ? toLocalInput(e0.ends_at) : '');

	// Computed in the browser → correct local-timezone epoch seconds.
	let startsUnix = $derived(startsLocal ? Math.floor(new Date(startsLocal).getTime() / 1000) : '');
	let endsUnix = $derived(endsLocal ? Math.floor(new Date(endsLocal).getTime() / 1000) : '');
</script>

<form method="POST" {action} use:enhance class="mt-6 space-y-5">
	{#if error}
		<p class="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
	{/if}

	<label class="block">
		<span class="text-sm font-medium text-stone-700">Title</span>
		<input
			name="title" bind:value={title} required maxlength="120"
			class="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
			placeholder="Annual Block Party"
		/>
	</label>

	<label class="block">
		<span class="text-sm font-medium text-stone-700">Location</span>
		<input
			name="location" bind:value={location} maxlength="200"
			class="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
			placeholder="Corner of Elm & 3rd"
		/>
	</label>

	<div class="grid gap-4 sm:grid-cols-2">
		<label class="block">
			<span class="text-sm font-medium text-stone-700">Starts</span>
			<input type="datetime-local" bind:value={startsLocal} required
				class="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
			<input type="hidden" name="starts_at" value={startsUnix} />
			<input type="hidden" name="starts_at_local" value={startsLocal} />
		</label>
		<label class="block">
			<span class="text-sm font-medium text-stone-700">Ends <span class="text-stone-400">(optional)</span></span>
			<input type="datetime-local" bind:value={endsLocal}
				class="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
			<input type="hidden" name="ends_at" value={endsUnix} />
			<input type="hidden" name="ends_at_local" value={endsLocal} />
		</label>
	</div>

	<label class="block">
		<span class="text-sm font-medium text-stone-700">Details <span class="text-stone-400">(Markdown)</span></span>
		<textarea
			name="description_md" bind:value={description} rows="8"
			class="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
			placeholder="What's happening, what to bring, who to contact…"
		></textarea>
	</label>

	<label class="flex items-center gap-2">
		<input type="checkbox" name="draft" value="1" checked={status === 'draft'} />
		<span class="text-sm text-stone-700">Save as draft (hidden from neighbors until published)</span>
	</label>

	<div class="flex items-center gap-3 pt-2">
		<button class="rounded-lg bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">{submitLabel}</button>
		<a href="/events" class="text-sm text-stone-500 hover:text-stone-900">Cancel</a>
	</div>
</form>
