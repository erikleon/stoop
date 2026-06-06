<script lang="ts">
	import { fmtDateTime } from '$lib/format';
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();
</script>

<svelte:head><title>Audit log · {SITE_NAME}</title></svelte:head>

<div class="flex items-center gap-3">
	<a href="/admin" class="text-sm text-stone-500 hover:text-stone-900">← Admin</a>
	<h1 class="text-2xl font-semibold tracking-tight">Audit log</h1>
</div>

<table class="mt-6 w-full text-sm">
	<thead class="text-left text-xs uppercase tracking-wide text-stone-400">
		<tr>
			<th class="py-2 pr-4 font-medium">When</th>
			<th class="py-2 pr-4 font-medium">Who</th>
			<th class="py-2 pr-4 font-medium">Action</th>
			<th class="py-2 pr-4 font-medium">Target</th>
			<th class="py-2 font-medium">Details</th>
		</tr>
	</thead>
	<tbody class="divide-y divide-stone-100">
		{#each data.entries as e (e.id)}
			<tr>
				<td class="py-2 pr-4 whitespace-nowrap text-stone-500">{fmtDateTime(e.created_at)}</td>
				<td class="py-2 pr-4">{e.actor_email ?? '—'}</td>
				<td class="py-2 pr-4 font-mono text-xs">{e.action}</td>
				<td class="py-2 pr-4 font-mono text-xs text-stone-500">{e.target ?? '—'}</td>
				<td class="py-2 font-mono text-xs text-stone-500">{e.metadata_json ?? ''}</td>
			</tr>
		{/each}
		{#if data.entries.length === 0}
			<tr><td colspan="5" class="py-4 text-stone-400">No activity yet.</td></tr>
		{/if}
	</tbody>
</table>
