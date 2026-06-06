import { redirect } from '@sveltejs/kit';
import { signIn } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import { peekLoginToken } from '$lib/server/tokens';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (event.locals.user) {
		throw redirect(303, event.locals.user.status === 'approved' ? '/' : '/pending');
	}
	// Non-destructive check only: we deliberately do NOT consume the token on
	// GET, so email scanners that prefetch the link can't burn it. Redemption
	// happens when the member clicks "Confirm" (the POST below).
	const token = event.url.searchParams.get('token') ?? '';
	const state = await peekLoginToken(getDb(event), token);
	return { token, state };
};

export const actions = {
	// Posts providerId=email-link + token through Auth.js → Credentials.authorize
	// redeems the token and mints the session.
	default: signIn
} satisfies Actions;
