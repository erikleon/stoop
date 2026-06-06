<script lang="ts">
	import { fmtDate } from '$lib/format';
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();
	let u = $derived(data.user);
	const roleLabel: Record<string, string> = { admin: 'Admin', host: 'Host', user: 'Member' };
</script>

<svelte:head><title>Profile · {SITE_NAME}</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Your profile</h1>

<div class="mt-6 flex items-center gap-4 rounded-xl border border-stone-200 bg-white p-5">
	{#if u.avatar_url}
		<img src={u.avatar_url} alt="" class="h-14 w-14 rounded-full" referrerpolicy="no-referrer" />
	{:else}
		<div class="flex h-14 w-14 items-center justify-center rounded-full bg-stone-200 text-xl font-medium text-stone-600">
			{(u.name ?? u.email).charAt(0).toUpperCase()}
		</div>
	{/if}
	<div>
		<div class="text-lg font-medium">{u.name ?? u.email}</div>
		<div class="text-sm text-stone-500">{u.email}</div>
		<div class="mt-1 text-xs text-stone-400">{roleLabel[u.role]} · joined {fmtDate(u.created_at)}</div>
	</div>
</div>

<p class="mt-4 text-sm text-stone-500">
	Your name and photo come from your Google account. To change them, update your Google profile.
</p>

<form method="POST" action="/signout" class="mt-6">
	<button class="rounded-lg border border-stone-300 px-4 py-2 text-sm hover:bg-stone-50">Sign out</button>
</form>
