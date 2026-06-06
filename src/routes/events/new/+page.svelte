<script lang="ts">
	import EventForm from '$lib/components/EventForm.svelte';
	import { SITE_NAME } from '$lib/config';
	let { form } = $props();
</script>

<svelte:head><title>New event · {SITE_NAME}</title></svelte:head>

<a href="/events" class="text-sm text-stone-500 hover:text-stone-900">← Events</a>
<h1 class="mt-2 text-2xl font-semibold tracking-tight">New event</h1>

<EventForm action="" submitLabel="Create event" error={form?.error} />
