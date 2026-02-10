import { requireUser } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import type { PageServerLoad } from './$types';

interface AuditRow {
	id: number;
	action: string;
	target: string | null;
	metadata_json: string | null;
	created_at: number;
	actor_email: string | null;
}

export const load: PageServerLoad = async (event) => {
	requireUser(event.locals, { role: 'admin' });
	const db = getDb(event);

	const rows = await db
		.prepare(
			`SELECT a.id, a.action, a.target, a.metadata_json, a.created_at, u.email AS actor_email
			 FROM audit_log a LEFT JOIN users u ON u.id = a.actor_user_id
			 ORDER BY a.created_at DESC LIMIT 200`
		)
		.all<AuditRow>();

	return { entries: rows.results };
};
