<script lang="ts">
	import { enhance } from '$app/forms';
	import { fmtDateTime } from '$lib/format';
	import { SITE_NAME } from '$lib/config';
	let { data, form } = $props();

	let ev = $derived(data.event);
	let myResponse = $derived(data.myRsvp?.response ?? '');
	const responses = [
		{ value: 'going', label: "I'm going", cls: 'bg-emerald-600 hover:bg-emerald-700' },
		{ value: 'maybe', label: 'Maybe', cls: 'bg-amber-500 hover:bg-amber-600' },
		{ value: 'no', label: "Can't make it", cls: 'bg-stone-500 hover:bg-stone-600' }
	];
</script>

<svelte:head><title>{ev.title} · {SITE_NAME}</title></svelte:head>

<a href="/events" class="text-sm text-stone-500 hover:text-stone-900">← Events</a>

<div class="mt-2 flex items-start justify-between gap-4">
	<div>
		<h1 class="text-2xl font-semibold tracking-tight">{ev.title}</h1>
		<div class="mt-1 text-stone-600">{fmtDateTime(ev.starts_at)}{#if ev.ends_at} – {fmtDateTime(ev.ends_at)}{/if}</div>
		{#if ev.location}<div class="text-stone-500">📍 {ev.location}</div>{/if}
	</div>
	{#if data.canManage}
		<a href="/events/{ev.slug}/edit" class="rounded-lg border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50">Edit</a>
	{/if}
</div>

{#if ev.status === 'cancelled'}
	<p class="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700">This event has been cancelled.</p>
{:else if ev.status === 'draft'}
	<p class="mt-4 rounded-lg bg-stone-100 px-4 py-2 text-sm text-stone-600">Draft — only you and admins can see this.</p>
{/if}

{#if data.descriptionHtml}
	<!-- Sanitized server-side via renderMarkdown(). -->
	<div class="prose prose-stone mt-6 max-w-none">{@html data.descriptionHtml}</div>
{/if}

{#if ev.status === 'published'}
	<section class="mt-8 rounded-xl border border-stone-200 bg-white p-5">
		<h2 class="font-semibold">Will you be there?</h2>
		<p class="text-sm text-stone-500">{data.goingHeadcount} going so far.</p>

		<form method="POST" action="?/rsvp" use:enhance class="mt-4 space-y-3">
			<div class="flex flex-wrap gap-2">
				{#each responses as r (r.value)}
					<button
						name="response" value={r.value}
						class="rounded-lg px-3 py-2 text-sm font-medium text-white {r.cls} {myResponse === r.value ? 'ring-2 ring-stone-900 ring-offset-2' : 'opacity-90'}"
					>{r.label}</button>
				{/each}
			</div>
			<div class="flex flex-wrap items-center gap-3">
				<label class="text-sm text-stone-600">
					Extra guests
					<input type="number" name="guests_count" min="0" max="20" value={data.myRsvp?.guests_count ?? 0}
						class="ml-2 w-16 rounded-lg border border-stone-300 px-2 py-1" />
				</label>
				<input type="text" name="comment" maxlength="280" placeholder="Bringing a dessert…" value={data.myRsvp?.comment ?? ''}
					class="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm" />
			</div>
			{#if form?.error}<p class="text-sm text-red-600">{form.error}</p>{/if}
			{#if myResponse}<p class="text-xs text-stone-400">Your response is saved — pick another to change it.</p>{/if}
		</form>
	</section>

	<section class="mt-6 grid gap-4 sm:grid-cols-2">
		<div>
			<h3 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Going ({data.going.length})</h3>
			<ul class="mt-2 space-y-1 text-sm">
				{#each data.going as a (a.user_id)}
					<li>{a.name ?? a.email}{#if a.guests_count > 0} <span class="text-stone-400">+{a.guests_count}</span>{/if}{#if a.comment} <span class="text-stone-400">— {a.comment}</span>{/if}</li>
				{:else}<li class="text-stone-400">No one yet.</li>{/each}
			</ul>
		</div>
		<div>
			<h3 class="text-sm font-semibold uppercase tracking-wide text-stone-500">Maybe ({data.maybe.length})</h3>
			<ul class="mt-2 space-y-1 text-sm">
				{#each data.maybe as a (a.user_id)}<li>{a.name ?? a.email}</li>{:else}<li class="text-stone-400">No one yet.</li>{/each}
			</ul>
		</div>
	</section>
{/if}
