<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { SITE_NAME, SITE_EMOJI } from '$lib/config';

	let { data }: { data: PageData } = $props();

	const messages: Record<string, string> = {
		used: 'This link has already been used. Request a fresh one from the sign-in page.',
		expired: 'This link has expired. Sign-in links are good for 15 minutes — request a new one.',
		unknown: "This link isn't valid. Request a new one from the sign-in page."
	};
</script>

<svelte:head><title>Confirm sign in · {SITE_NAME}</title></svelte:head>

<div class="flex min-h-screen items-center justify-center px-4">
	<div class="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
		<div class="mb-2 text-4xl">{SITE_EMOJI}</div>
		<h1 class="text-xl font-semibold text-stone-900">{SITE_NAME}</h1>

		{#if data.state === 'valid'}
			<p class="mt-2 text-sm text-stone-500">You're one tap away from signing in.</p>
			<form method="POST" use:enhance class="mt-6">
				<input type="hidden" name="providerId" value="email-link" />
				<input type="hidden" name="token" value={data.token} />
				<input type="hidden" name="redirectTo" value="/" />
				<button
					class="w-full rounded-lg bg-stone-900 px-4 py-2.5 font-medium text-white transition hover:bg-stone-800"
				>
					Confirm sign in
				</button>
			</form>
		{:else}
			<p class="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
				{messages[data.state] ?? messages.unknown}
			</p>
			<a href="/login" class="mt-5 inline-block text-sm font-medium text-stone-700 underline">
				Back to sign in
			</a>
		{/if}
	</div>
</div>
