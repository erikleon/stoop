import { sequence } from '@sveltejs/kit/hooks';
import { redirect, type Handle } from '@sveltejs/kit';
import { authHandle } from '$lib/server/auth';
import { getUserByEmail } from '$lib/server/db';

// Routes reachable without an approved account.
const PUBLIC = [/^\/login(\/|$)/, /^\/auth\//, /^\/favicon\./];

/**
 * Resolve the signed-in member fresh from D1 on every request (so approval and
 * suspension take effect immediately, without re-login) and enforce gating:
 *   - not signed in  → /login
 *   - not approved   → /pending
 */
const gate: Handle = async ({ event, resolve }) => {
	const session = await event.locals.auth();
	const email = session?.user?.email;
	event.locals.user =
		email && event.platform ? await getUserByEmail(event.platform.env.DB, email) : null;

	const path = event.url.pathname;
	const isPublic = PUBLIC.some((re) => re.test(path));
	// Reachable by any signed-in member regardless of approval status.
	const authAllowed = path === '/pending' || path === '/signout';

	if (!isPublic) {
		if (!event.locals.user) throw redirect(303, '/login');
		if (event.locals.user.status !== 'approved' && !authAllowed) {
			throw redirect(303, '/pending');
		}
		if (event.locals.user.status === 'approved' && path === '/pending') {
			throw redirect(303, '/');
		}
	}

	return resolve(event);
};

export const handle = sequence(authHandle, gate);
