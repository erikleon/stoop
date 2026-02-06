import { redirect } from '@sveltejs/kit';
import { signOut } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

// No GET view; bounce to home.
export const load: PageServerLoad = () => {
	throw redirect(303, '/');
};

export const actions = { default: signOut } satisfies Actions;
