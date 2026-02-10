import { requireUser } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import type { PageServerLoad } from './$types';

interface MemberRow {
	name: string | null;
	email: string;
	avatar_url: string | null;
	role: 'admin' | 'host' | 'user';
}

export const load: PageServerLoad = async (event) => {
	requireUser(event.locals);
	const db = getDb(event);
	const rows = await db
		.prepare(
			"SELECT name, email, avatar_url, role FROM users WHERE status='approved' ORDER BY (role='admin') DESC, (role='host') DESC, name, email"
		)
		.all<MemberRow>();
	return { members: rows.results };
};
