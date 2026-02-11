import { fail, redirect } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { getDb, audit } from '$lib/server/db';
import { readEventForm, uniqueSlug } from '$lib/server/events';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	requireUser(event.locals, { role: 'host' });
};

export const actions = {
	default: async (event) => {
		const me = requireUser(event.locals, { role: 'host' });
		const db = getDb(event);
		const parsed = readEventForm(await event.request.formData());
		if (!parsed.ok) return fail(400, { error: parsed.error });

		const v = parsed.value;
		const slug = await uniqueSlug(db, v.title);
		await db
			.prepare(
				`INSERT INTO events (slug, title, description_md, location, starts_at, ends_at, status, created_by)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(slug, v.title, v.description_md, v.location, v.starts_at, v.ends_at, v.status, me.id)
			.run();
		await audit(db, me.id, 'event.create', `event:${slug}`);

		throw redirect(303, `/events/${slug}`);
	}
} satisfies Actions;
