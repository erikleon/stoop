<script lang="ts">
	import { enhance } from '$app/forms';
	import { fmtDate } from '$lib/format';
	import type { Role } from '$lib/types';
	import { SITE_NAME } from '$lib/config';

	let { data, form } = $props();

	const roles: Role[] = ['user', 'host', 'admin'];
	const roleBadge: Record<Role, string> = {
		admin: 'bg-amber-100 text-amber-800',
		host: 'bg-sky-100 text-sky-800',
		user: 'bg-stone-100 text-stone-600'
	};
</script>

<svelte:head><title>Admin · {SITE_NAME}</title></svelte:head>

<div class="flex items-center justify-between">
	<h1 class="text-2xl font-semibold tracking-tight">Admin</h1>
	<a href="/admin/audit" class="text-sm text-stone-500 hover:text-stone-900">Audit log →</a>
</div>

{#if form?.error}
	<p class="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{form.error}</p>
{/if}

<!-- Pending approvals -->
<section class="mt-6">
	<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">
		Pending approvals ({data.pending.length})
	</h2>
	{#if data.pending.length === 0}
		<p class="mt-2 text-sm text-stone-400">No one is waiting for approval.</p>
	{:else}
		<ul class="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
			{#each data.pending as u (u.id)}
				<li class="flex items-center gap-3 px-4 py-3">
					<div class="flex-1">
						<div class="font-medium">{u.name ?? u.email}</div>
						<div class="text-xs text-stone-500">{u.email} · joined {fmtDate(u.created_at)}</div>
					</div>
					<form method="POST" action="?/approve" use:enhance>
						<input type="hidden" name="userId" value={u.id} />
						<button class="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">Approve</button>
					</form>
					<form method="POST" action="?/remove" use:enhance>
						<input type="hidden" name="userId" value={u.id} />
						<button class="rounded-lg px-3 py-1.5 text-sm text-stone-500 hover:bg-stone-100">Remove</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<!-- Members -->
<section class="mt-8">
	<h2 class="text-sm font-semibold uppercase tracking-wide text-stone-500">
		Members ({data.members.length})
	</h2>
	<ul class="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
		{#each data.members as u (u.id)}
			<li class="flex flex-wrap items-center gap-3 px-4 py-3">
				<div class="min-w-48 flex-1">
					<div class="flex items-center gap-2">
						<span class="font-medium">{u.name ?? u.email}</span>
						<span class="rounded-full px-2 py-0.5 text-xs font-medium {roleBadge[u.role]}">{u.role}</span>
						{#if u.status === 'suspended'}
							<span class="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">suspended</span>
						{/if}
					</div>
					<div class="text-xs text-stone-500">{u.email}</div>
				</div>

				<form method="POST" action="?/setRole" use:enhance class="flex items-center gap-1">
					<input type="hidden" name="userId" value={u.id} />
					<select
						name="role"
						value={u.role}
						onchange={(e) => e.currentTarget.form?.requestSubmit()}
						class="rounded-lg border border-stone-300 px-2 py-1 text-sm"
					>
						{#each roles as r (r)}<option value={r}>{r}</option>{/each}
					</select>
				</form>

				{#if u.status === 'suspended'}
					<form method="POST" action="?/reinstate" use:enhance>
						<input type="hidden" name="userId" value={u.id} />
						<button class="rounded-lg px-3 py-1.5 text-sm text-emerald-700 hover:bg-emerald-50">Reinstate</button>
					</form>
				{:else}
					<form method="POST" action="?/suspend" use:enhance>
						<input type="hidden" name="userId" value={u.id} />
						<button class="rounded-lg px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">Suspend</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
</section>
