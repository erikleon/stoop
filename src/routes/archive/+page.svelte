<script lang="ts">
	import { fmtDate, threadHref } from '$lib/format';
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();

	function pageUrl(p: number): string {
		const sp = new URLSearchParams();
		if (data.query.q) sp.set('q', data.query.q);
		if (data.query.from) sp.set('from', data.query.from);
		if (data.query.after) sp.set('after', data.query.after);
		if (data.query.before) sp.set('before', data.query.before);
		if (p > 1) sp.set('page', String(p));
		return `/archive?${sp}`;
	}
</script>

<svelte:head><title>Archive · {SITE_NAME}</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Listserv archive</h1>
<p class="mt-1 text-sm text-stone-500">Search the full history of the neighborhood Google Group.</p>

<form method="GET" class="mt-6 space-y-3">
	<input
		name="q" value={data.query.q} placeholder="Search messages…" autocomplete="off"
		class="w-full rounded-lg border border-stone-300 px-4 py-2.5"
	/>
	<div class="flex flex-wrap gap-3 text-sm">
		<input name="from" value={data.query.from} placeholder="from: email"
			class="flex-1 rounded-lg border border-stone-300 px-3 py-1.5" />
		<label class="flex items-center gap-1 text-stone-500">After
			<input type="date" name="after" value={data.query.after} class="rounded-lg border border-stone-300 px-2 py-1" />
		</label>
		<label class="flex items-center gap-1 text-stone-500">Before
			<input type="date" name="before" value={data.query.before} class="rounded-lg border border-stone-300 px-2 py-1" />
		</label>
		<button class="rounded-lg bg-stone-900 px-4 py-1.5 font-medium text-white hover:bg-stone-700">Search</button>
	</div>
</form>

<div class="mt-6">
	{#if data.items.length === 0}
		<p class="text-sm text-stone-400">
			{data.mode === 'search' ? 'No messages matched your search.' : 'No messages archived yet.'}
		</p>
	{:else}
		<ul class="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
			{#each data.items as m (m.id)}
				<li>
					<a href={threadHref(m.thread_id, m.id)} class="block px-4 py-3 hover:bg-stone-50">
						<div class="flex items-baseline justify-between gap-3">
							<span class="font-medium text-stone-800">{m.subject || '(no subject)'}</span>
							<span class="shrink-0 text-xs text-stone-400">{fmtDate(m.sent_at)}</span>
						</div>
						<div class="text-xs text-stone-500">{m.from_name ?? m.from_email}</div>
						{#if m.snippetHtml}
							<!-- Email text escaped server-side; only <mark> reinjected. -->
							<p class="mt-1 text-sm text-stone-600 [&_mark]:bg-amber-200 [&_mark]:text-stone-900">{@html m.snippetHtml}</p>
						{/if}
					</a>
				</li>
			{/each}
		</ul>

		<div class="mt-4 flex items-center justify-between text-sm">
			{#if data.page > 1}<a href={pageUrl(data.page - 1)} class="text-stone-600 hover:text-stone-900">← Newer</a>{:else}<span></span>{/if}
			{#if data.hasNext}<a href={pageUrl(data.page + 1)} class="text-stone-600 hover:text-stone-900">Older →</a>{/if}
		</div>
	{/if}
</div>
