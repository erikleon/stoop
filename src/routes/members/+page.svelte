<script lang="ts">
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();
	const roleLabel: Record<string, string> = { admin: 'Admin', host: 'Host', user: '' };
</script>

<svelte:head><title>Members · {SITE_NAME}</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Members</h1>
<p class="mt-1 text-sm text-stone-500">{data.members.length} neighbors on the block.</p>

<ul class="mt-6 grid gap-3 sm:grid-cols-2">
	{#each data.members as m (m.email)}
		<li class="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3">
			{#if m.avatar_url}
				<img src={m.avatar_url} alt="" class="h-9 w-9 rounded-full" referrerpolicy="no-referrer" />
			{:else}
				<div class="flex h-9 w-9 items-center justify-center rounded-full bg-stone-200 text-sm font-medium text-stone-600">
					{(m.name ?? m.email).charAt(0).toUpperCase()}
				</div>
			{/if}
			<div class="min-w-0 flex-1">
				<div class="truncate font-medium">{m.name ?? m.email}</div>
				<div class="truncate text-xs text-stone-500">{m.email}</div>
			</div>
			{#if roleLabel[m.role]}
				<span class="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">{roleLabel[m.role]}</span>
			{/if}
		</li>
	{/each}
</ul>
