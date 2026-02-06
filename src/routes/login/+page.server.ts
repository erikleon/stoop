import { redirect } from '@sveltejs/kit';
import { signIn } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	// Already signed in? Skip the login screen.
	if (locals.user) throw redirect(303, locals.user.status === 'approved' ? '/' : '/pending');
};

export const actions = { default: signIn } satisfies Actions;
