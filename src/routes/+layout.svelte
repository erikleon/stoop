<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { hasRole } from '$lib/types';
	import { SITE_NAME, SITE_EMOJI } from '$lib/config';

	let { data, children } = $props();
	let user = $derived(data.user);
	let isAdmin = $derived(!!user && hasRole(user.role, 'admin'));

	const nav = [
		{ href: '/', label: 'Home' },
		{ href: '/events', label: 'Events' },
		{ href: '/archive', label: 'Archive' },
		{ href: '/members', label: 'Members' }
	];
</script>

{#if user && user.status === 'approved'}
	<div class="min-h-screen">
		<header class="border-b border-stone-200 bg-white">
			<div class="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
				<a href="/" class="font-semibold tracking-tight text-stone-900">{SITE_EMOJI} {SITE_NAME}</a>
				<nav class="flex flex-1 items-center gap-1 text-sm">
					{#each nav as item (item.href)}
						<a
							href={item.href}
							class="rounded px-3 py-1.5 hover:bg-stone-100 {page.url.pathname === item.href
								? 'bg-stone-100 font-medium'
								: 'text-stone-600'}">{item.label}</a
						>
					{/each}
					{#if isAdmin}
						<a
							href="/admin"
							class="rounded px-3 py-1.5 hover:bg-stone-100 {page.url.pathname.startsWith('/admin')
								? 'bg-stone-100 font-medium'
								: 'text-stone-600'}">Admin</a
						>
					{/if}
				</nav>
				<div class="flex items-center gap-3 text-sm">
					<a href="/profile" class="text-stone-600 hover:text-stone-900">{user.name ?? user.email}</a>
					<form method="POST" action="/signout">
						<button class="rounded px-2 py-1 text-stone-500 hover:bg-stone-100">Sign out</button>
					</form>
				</div>
			</div>
		</header>
		<main class="mx-auto max-w-5xl px-4 py-8">
			{@render children()}
		</main>
	</div>
{:else}
	{@render children()}
{/if}
