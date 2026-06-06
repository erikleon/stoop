import { redirect, fail } from '@sveltejs/kit';
import { signIn } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import { createLoginToken, pruneExpiredTokens } from '$lib/server/tokens';
import { sendLoginLink } from '$lib/server/mail';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	// Already signed in? Skip the login screen.
	if (locals.user) throw redirect(303, locals.user.status === 'approved' ? '/' : '/pending');
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const actions = {
	// Google OAuth: the form posts providerId=google, handled by Auth.js.
	google: signIn,

	// Email magic link: mint a one-time token and email a sign-in link. We always
	// respond the same way ("check your inbox") whether or not the address is a
	// known member, so this can't be used to probe who's on the block.
	link: async (event) => {
		const form = await event.request.formData();
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		if (!EMAIL_RE.test(email)) {
			return fail(400, { email, error: 'Enter a valid email address.' });
		}

		const db = getDb(event);
		await pruneExpiredTokens(db);

		const ip = event.request.headers.get('cf-connecting-ip');
		const raw = await createLoginToken(db, email, ip);
		// raw === null means the per-email rate limit kicked in; stay quiet.
		if (raw) {
			const url = `${event.url.origin}/login/verify?token=${encodeURIComponent(raw)}`;
			try {
				await sendLoginLink(event.platform!.env, email, url);
			} catch {
				return fail(500, { email, error: 'Could not send the email right now. Please try again.' });
			}
		}
		return { sent: true, email };
	}
} satisfies Actions;
