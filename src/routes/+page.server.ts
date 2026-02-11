import { requireUser } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import { hasRole } from '$lib/types';
import type { EventRow } from '$lib/server/events';
import type { PageServerLoad } from './$types';

interface RecentMessage {
	id: number;
	thread_id: string;
	subject: string;
	from_name: string | null;
	from_email: string;
	sent_at: number;
}

export const load: PageServerLoad = async (event) => {
	const me = requireUser(event.locals);
	const db = getDb(event);
	const now = Math.floor(Date.now() / 1000);

	const upcoming = await db
		.prepare(
			`SELECT * FROM events WHERE status='published' AND COALESCE(ends_at, starts_at) >= ?
			 ORDER BY starts_at ASC LIMIT 5`
		)
		.bind(now)
		.all<EventRow>();

	const recent = await db
		.prepare(
			`SELECT id, thread_id, subject, from_name, from_email, sent_at
			 FROM messages ORDER BY sent_at DESC LIMIT 6`
		)
		.all<RecentMessage>();

	return {
		upcoming: upcoming.results,
		recent: recent.results,
		canCreate: hasRole(me.role, 'host')
	};
};
