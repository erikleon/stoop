import { error, fail } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { getDb, audit } from '$lib/server/db';
import { canManageEvent, type EventRow } from '$lib/server/events';
import { renderMarkdown } from '$lib/server/markdown';
import type { Actions, PageServerLoad } from './$types';

interface Attendee {
	user_id: number;
	name: string | null;
	email: string;
	response: 'going' | 'maybe' | 'no';
	guests_count: number;
	comment: string | null;
}

async function loadEvent(db: D1Database, slug: string): Promise<EventRow | null> {
	return db.prepare('SELECT * FROM events WHERE slug = ?').bind(slug).first<EventRow>();
}

export const load: PageServerLoad = async (event) => {
	const me = requireUser(event.locals);
	const db = getDb(event);
	const ev = await loadEvent(db, event.params.slug);
	if (!ev) throw error(404, 'Event not found');

	const canManage = canManageEvent(me, ev);
	if (ev.status === 'draft' && !canManage) throw error(404, 'Event not found');

	const attendees = await db
		.prepare(
			`SELECT r.user_id, u.name, u.email, r.response, r.guests_count, r.comment
			 FROM event_rsvps r JOIN users u ON u.id = r.user_id
			 WHERE r.event_id = ? ORDER BY r.response, u.name, u.email`
		)
		.bind(ev.id)
		.all<Attendee>();

	const mine = attendees.results.find((a) => a.user_id === me.id) ?? null;
	const going = attendees.results.filter((a) => a.response === 'going');
	const maybe = attendees.results.filter((a) => a.response === 'maybe');
	const goingHeadcount = going.reduce((n, a) => n + 1 + a.guests_count, 0);

	return {
		event: ev,
		descriptionHtml: renderMarkdown(ev.description_md),
		canManage,
		going,
		maybe,
		goingHeadcount,
		myRsvp: mine
	};
};

export const actions = {
	rsvp: async (event) => {
		const me = requireUser(event.locals);
		const db = getDb(event);
		const ev = await loadEvent(db, event.params.slug);
		if (!ev) throw error(404, 'Event not found');
		if (ev.status !== 'published') return fail(400, { error: 'RSVPs are closed for this event.' });

		const form = await event.request.formData();
		const response = String(form.get('response') ?? '');
		if (!['going', 'maybe', 'no'].includes(response)) return fail(400, { error: 'Bad request' });
		const guests = Math.max(0, Math.min(20, Number(form.get('guests_count')) || 0));
		const comment = String(form.get('comment') ?? '').trim().slice(0, 280) || null;

		await db
			.prepare(
				`INSERT INTO event_rsvps (event_id, user_id, response, guests_count, comment, updated_at)
				 VALUES (?1, ?2, ?3, ?4, ?5, unixepoch())
				 ON CONFLICT(event_id, user_id) DO UPDATE SET
					response=excluded.response, guests_count=excluded.guests_count,
					comment=excluded.comment, updated_at=unixepoch()`
			)
			.bind(ev.id, me.id, response, guests, comment)
			.run();
		return { ok: true };
	},

	cancelEvent: async (event) => {
		const me = requireUser(event.locals, { role: 'host' });
		const db = getDb(event);
		const ev = await loadEvent(db, event.params.slug);
		if (!ev) throw error(404, 'Event not found');
		if (!canManageEvent(me, ev)) throw error(403, 'Not your event to cancel.');

		await db.prepare("UPDATE events SET status='cancelled' WHERE id=?").bind(ev.id).run();
		await audit(db, me.id, 'event.cancel', `event:${ev.slug}`);
		return { ok: true };
	}
} satisfies Actions;
