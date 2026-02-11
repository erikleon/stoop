import { error, fail, redirect } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { getDb, audit } from '$lib/server/db';
import { canManageEvent, readEventForm, type EventRow } from '$lib/server/events';
import { hasRole } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

async function loadEvent(db: D1Database, slug: string): Promise<EventRow | null> {
	return db.prepare('SELECT * FROM events WHERE slug = ?').bind(slug).first<EventRow>();
}

export const load: PageServerLoad = async (event) => {
	const me = requireUser(event.locals, { role: 'host' });
	const db = getDb(event);
	const ev = await loadEvent(db, event.params.slug);
	if (!ev) throw error(404, 'Event not found');
	if (!canManageEvent(me, ev)) throw error(403, 'Not your event to edit.');
	return { event: ev, canDelete: hasRole(me.role, 'admin') };
};

export const actions = {
	default: async (event) => {
		const me = requireUser(event.locals, { role: 'host' });
		const db = getDb(event);
		const ev = await loadEvent(db, event.params.slug);
		if (!ev) throw error(404, 'Event not found');
		if (!canManageEvent(me, ev)) throw error(403, 'Not your event to edit.');

		const parsed = readEventForm(await event.request.formData());
		if (!parsed.ok) return fail(400, { error: parsed.error });
		const v = parsed.value;

		// Slug stays stable so existing links keep working.
		await db
			.prepare(
				`UPDATE events SET title=?, description_md=?, location=?, starts_at=?, ends_at=?, status=? WHERE id=?`
			)
			.bind(v.title, v.description_md, v.location, v.starts_at, v.ends_at, v.status, ev.id)
			.run();
		await audit(db, me.id, 'event.update', `event:${ev.slug}`);

		throw redirect(303, `/events/${ev.slug}`);
	},

	delete: async (event) => {
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const ev = await loadEvent(db, event.params.slug);
		if (!ev) throw error(404, 'Event not found');

		await db.prepare('DELETE FROM events WHERE id=?').bind(ev.id).run();
		await audit(db, me.id, 'event.delete', `event:${ev.slug}`);
		throw redirect(303, '/events');
	}
} satisfies Actions;
