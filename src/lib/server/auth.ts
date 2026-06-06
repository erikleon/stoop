import { SvelteKitAuth } from '@auth/sveltekit';
import Google from '@auth/sveltekit/providers/google';
import Credentials from '@auth/sveltekit/providers/credentials';
import { redirect, error, type RequestEvent } from '@sveltejs/kit';
import { hasRole, type Role, type Status, type User } from '$lib/types';
import { consumeLoginToken } from '$lib/server/tokens';

/** The subset of the member record we keep on `event.locals.user`. */
export type SessionUser = User;

/**
 * Insert or update a member, keyed on email so the same row serves both sign-in
 * methods (Google OAuth and magic link) and allowlist-seeded rows.
 *
 * Keying on email means an allowlist-seeded row (email present, google_sub null)
 * gets its google_sub attached on first Google login instead of producing a
 * duplicate; a magic-link member simply leaves google_sub null. Brand-new
 * members are created as ('user','pending'). Emails listed in BOOTSTRAP_ADMINS
 * are force-promoted to ('admin','approved') to solve the first-admin
 * chicken-and-egg.
 */
async function upsertMember(
	db: D1Database,
	bootstrapAdmins: Set<string>,
	profile: { sub?: string | null; email?: string | null; name?: string | null; picture?: string | null }
): Promise<void> {
	const email = profile.email?.toLowerCase();
	if (!email) return;

	await db
		.prepare(
			`INSERT INTO users (google_sub, email, name, avatar_url)
			 VALUES (?1, ?2, ?3, ?4)
			 ON CONFLICT(email) DO UPDATE SET
				google_sub = COALESCE(users.google_sub, excluded.google_sub),
				name       = COALESCE(excluded.name, users.name),
				avatar_url = COALESCE(excluded.avatar_url, users.avatar_url)`
		)
		.bind(profile.sub ?? null, email, profile.name ?? null, profile.picture ?? null)
		.run();

	if (bootstrapAdmins.has(email)) {
		await db
			.prepare(
				`UPDATE users SET role='admin', status='approved', approved_at=unixepoch()
				 WHERE email = ? AND (role != 'admin' OR status != 'approved')`
			)
			.bind(email)
			.run();
	}
}

function parseAdmins(raw: string | undefined): Set<string> {
	return new Set(
		(raw ?? '')
			.split(',')
			.map((s) => s.trim().toLowerCase())
			.filter(Boolean)
	);
}

export const { handle: authHandle, signIn, signOut } = SvelteKitAuth(async (event) => {
	const env = event.platform?.env;
	if (!env) throw error(500, 'Platform env not available');

	const bootstrapAdmins = parseAdmins(env.BOOTSTRAP_ADMINS);

	return {
		secret: env.AUTH_SECRET,
		trustHost: true,
		session: { strategy: 'jwt' },
		pages: { signIn: '/login' },
		providers: [
			Google({
				clientId: env.AUTH_GOOGLE_ID,
				clientSecret: env.AUTH_GOOGLE_SECRET,
				// Force account chooser + refresh consent; only need basic profile.
				authorization: { params: { prompt: 'select_account' } }
			}),
			// Magic-link sign-in for members without a Google account. The raw
			// token (from the emailed link) is redeemed here, atomically and once;
			// a valid token is proof of email ownership, so we upsert and admit.
			Credentials({
				id: 'email-link',
				name: 'Email link',
				credentials: { token: {} },
				async authorize(creds) {
					const raw = typeof creds?.token === 'string' ? creds.token : '';
					const email = await consumeLoginToken(env.DB, raw);
					if (!email) return null;
					await upsertMember(env.DB, bootstrapAdmins, { email });
					return { id: email, email };
				}
			})
		],
		callbacks: {
			async signIn({ account, profile, user }) {
				if (account?.provider === 'google') {
					if (!profile?.email) return false;
					await upsertMember(env.DB, bootstrapAdmins, profile);
					return true; // everyone may authenticate; access is gated by status downstream
				}
				// Magic link: authorize() already validated the token and upserted.
				return !!user?.email;
			},
			async jwt({ token, profile, user }) {
				const email = profile?.email ?? user?.email;
				if (email) token.email = email.toLowerCase();
				return token;
			},
			async session({ session, token }) {
				if (token.email) session.user.email = token.email as string;
				return session;
			}
		}
	};
});

/**
 * Guard for `load` functions and form actions. Returns the approved member, or
 * throws a redirect/403. Use `role` to require host/admin privileges.
 */
export function requireUser(
	locals: App.Locals,
	opts: { role?: Role } = {}
): SessionUser {
	const u = locals.user;
	if (!u) throw redirect(303, '/login');
	if (u.status !== 'approved') throw redirect(303, '/pending');
	if (opts.role && !hasRole(u.role, opts.role)) throw error(403, 'You do not have access to this page.');
	return u;
}

export type { Role, Status };
export { hasRole };
export type { RequestEvent };
