<script lang="ts">
	import { SITE_NAME } from '$lib/config';
	let { data } = $props();
	let suspended = $derived(data.user?.status === 'suspended');
</script>

<svelte:head><title>{suspended ? 'Access paused' : 'Pending approval'} · {SITE_NAME}</title></svelte:head>

<div class="flex min-h-screen items-center justify-center px-4">
	<div class="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
		{#if suspended}
			<div class="mb-2 text-4xl">🚫</div>
			<h1 class="text-xl font-semibold text-stone-900">Access paused</h1>
			<p class="mt-2 text-sm text-stone-500">
				Your access to {SITE_NAME} has been paused. If you think this is a mistake, reach out to a
				block admin.
			</p>
		{:else}
			<div class="mb-2 text-4xl">👋</div>
			<h1 class="text-xl font-semibold text-stone-900">You're almost in</h1>
			<p class="mt-2 text-sm text-stone-500">
				Thanks for signing in, {data.user?.name ?? data.user?.email}. A block admin needs to approve
				your account before you can see neighborhood pages. You'll get access as soon as they do.
			</p>
		{/if}
		<form method="POST" action="/signout" class="mt-6">
			<button class="text-sm text-stone-500 underline hover:text-stone-700">Sign out</button>
		</form>
	</div>
</div>
