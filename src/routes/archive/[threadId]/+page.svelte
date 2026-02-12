<script lang="ts">
	import { enhance } from '$app/forms';
	import { fmtDateTime } from '$lib/format';
	let { data } = $props();
</script>

<svelte:head><title>{data.subject} · Archive</title></svelte:head>

<a href="/archive" class="text-sm text-stone-500 hover:text-stone-900">← Archive</a>
<h1 class="mt-2 text-2xl font-semibold tracking-tight">{data.subject}</h1>
<p class="mt-1 text-sm text-stone-500">{data.messages.length} message{data.messages.length === 1 ? '' : 's'} in this thread</p>

<div class="mt-6 space-y-4">
	{#each data.messages as m (m.id)}
		<article id="m{m.id}" class="rounded-xl border border-stone-200 bg-white p-5 target:ring-2 target:ring-amber-300">
			<header class="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-2">
				<div>
					<span class="font-medium text-stone-800">{m.from_name ?? m.from_email}</span>
					{#if m.from_name}<span class="ml-2 text-xs text-stone-400">{m.from_email}</span>{/if}
				</div>
				<time class="shrink-0 text-xs text-stone-400">{fmtDateTime(m.sent_at)}</time>
			</header>

			<!-- Plain text by default (Svelte escapes it → no XSS from email content). -->
			<pre class="mt-3 font-sans text-sm whitespace-pre-wrap break-words text-stone-700">{m.body_text}</pre>

			{#if m.body_html_sanitized}
				<details class="mt-2">
					<summary class="cursor-pointer text-xs text-stone-400 hover:text-stone-600">View formatted version</summary>
					<!-- body_html_sanitized was sanitized at ingest with a strict allowlist. -->
					<div class="prose prose-sm prose-stone mt-2 max-w-none">{@html m.body_html_sanitized}</div>
				</details>
			{/if}

			{#if data.canRedact}
				<form
					method="POST" action="?/redact" use:enhance
					onsubmit={(e) => { if (!confirm('Redact this message? This cannot be undone.')) e.preventDefault(); }}
					class="mt-3"
				>
					<input type="hidden" name="messageId" value={m.id} />
					<button class="text-xs text-red-500 hover:underline">Redact</button>
				</form>
			{/if}
		</article>
	{/each}
</div>
