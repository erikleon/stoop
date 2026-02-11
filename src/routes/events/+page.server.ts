import { requireUser } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import { hasRole } from '$lib/types';
import type { EventRow } from '$lib/server/events';
import type { PageServerLoad } from './$types';

interface EventListRow extends EventRow {
	going_count: number;
}

export const load: PageServerLoad = async (event) => {
	const me = requireUser(event.locals);
	const db = getDb(event);
	const now = Math.floor(Date.now() / 1000);

	const select = `
		SELECT e.*, COALESCE(SUM(CASE WHEN r.response='going' THEN 1 + r.guests_count END), 0) AS going_count
		FROM events e LEFT JOIN event_rsvps r ON r.event_id = e.id`;

	const upcoming = await db
		.prepare(
			`${select} WHERE e.status IN ('published','cancelled') AND COALESCE(e.ends_at, e.starts_at) >= ?
			 GROUP BY e.id ORDER BY e.starts_at ASC`
		)
		.bind(now)
		.all<EventListRow>();

	const past = await db
		.prepare(
			`${select} WHERE e.status='published' AND COALESCE(e.ends_at, e.starts_at) < ?
			 GROUP BY e.id ORDER BY e.starts_at DESC LIMIT 50`
		)
		.bind(now)
		.all<EventListRow>();

	// Hosts/admins see their own drafts.
	let drafts: EventListRow[] = [];
	if (hasRole(me.role, 'host')) {
		const d = await db
			.prepare(
				`${select} WHERE e.status='draft' AND (e.created_by = ? OR ?) GROUP BY e.id ORDER BY e.starts_at ASC`
			)
			.bind(me.id, hasRole(me.role, 'admin') ? 1 : 0)
			.all<EventListRow>();
		drafts = d.results;
	}

	return {
		upcoming: upcoming.results,
		past: past.results,
		drafts,
		canCreate: hasRole(me.role, 'host')
	};
};
