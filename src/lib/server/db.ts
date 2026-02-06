import type { RequestEvent } from '@sveltejs/kit';
import { error } from '@sveltejs/kit';
import type { User } from '$lib/types';

/** Pull the D1 binding off the platform, erroring loudly if it is missing. */
export function getDb(event: { platform?: App.Platform }): D1Database {
	const db = event.platform?.env?.DB;
	if (!db) throw error(500, 'Database binding (DB) is not available');
	return db;
}

export async function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
	return db
		.prepare('SELECT * FROM users WHERE email = ?')
		.bind(email.toLowerCase())
		.first<User>();
}

export async function getUserById(db: D1Database, id: number): Promise<User | null> {
	return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
}

/** Append an entry to the audit log. Never throws into the request path. */
export async function audit(
	db: D1Database,
	actorUserId: number | null,
	action: string,
	target: string | null,
	metadata?: unknown
): Promise<void> {
	try {
		await db
			.prepare(
				'INSERT INTO audit_log (actor_user_id, action, target, metadata_json) VALUES (?, ?, ?, ?)'
			)
			.bind(actorUserId, action, target, metadata ? JSON.stringify(metadata) : null)
			.run();
	} catch (e) {
		console.error('audit log write failed', e);
	}
}

export type { RequestEvent };
