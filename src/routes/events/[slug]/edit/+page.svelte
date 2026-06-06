<script lang="ts">
	import { enhance } from '$app/forms';
	import EventForm from '$lib/components/EventForm.svelte';
	import { SITE_NAME } from '$lib/config';
	let { data, form } = $props();
</script>

<svelte:head><title>Edit {data.event.title} · {SITE_NAME}</title></svelte:head>

<a href="/events/{data.event.slug}" class="text-sm text-stone-500 hover:text-stone-900">← Back to event</a>
<h1 class="mt-2 text-2xl font-semibold tracking-tight">Edit event</h1>

<EventForm action="" submitLabel="Save changes" event={data.event} error={form?.error} />

{#if data.canDelete}
	<form
		method="POST" action="?/delete"
		use:enhance
		onsubmit={(e) => { if (!confirm('Permanently delete this event and its RSVPs?')) e.preventDefault(); }}
		class="mt-8 border-t border-stone-200 pt-6"
	>
		<button class="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">Delete event</button>
	</form>
{/if}
