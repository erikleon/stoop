import { error } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { getDb, audit } from '$lib/server/db';
import { hasRole } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

interface ThreadMessage {
	id: number;
	subject: string;
	from_name: string | null;
	from_email: string;
	sent_at: number;
	body_text: string;
	body_html_sanitized: string | null;
}

export const load: PageServerLoad = async (event) => {
	const me = requireUser(event.locals);
	const db = getDb(event);

	const rows = await db
		.prepare(
			`SELECT id, subject, from_name, from_email, sent_at, body_text, body_html_sanitized
			 FROM messages WHERE thread_id = ? ORDER BY sent_at ASC`
		)
		.bind(event.params.threadId)
		.all<ThreadMessage>();

	if (rows.results.length === 0) throw error(404, 'Thread not found');

	return {
		subject: rows.results[0].subject || '(no subject)',
		messages: rows.results,
		canRedact: hasRole(me.role, 'admin')
	};
};

export const actions = {
	// Admins can redact a message to honor a neighbor's removal request.
	redact: async (event) => {
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const id = Number((await event.request.formData()).get('messageId'));
		if (!Number.isInteger(id)) throw error(400, 'Bad request');

		await db
			.prepare(
				"UPDATE messages SET body_text='[removed]', body_html_sanitized=NULL, subject='[removed]' WHERE id=?"
			)
			.bind(id)
			.run();
		await audit(db, me.id, 'message.redact', `message:${id}`);
		return { ok: true };
	}
} satisfies Actions;
