import { hasRole, type Role } from '$lib/types';

export interface EventRow {
	id: number;
	slug: string;
	title: string;
	description_md: string;
	location: string | null;
	starts_at: number;
	ends_at: number | null;
	status: 'draft' | 'published' | 'cancelled';
	cover_image_key: string | null;
	created_by: number;
	created_at: number;
}

/** Admins can manage any event; hosts only their own. */
export function canManageEvent(user: { id: number; role: Role }, ev: { created_by: number }): boolean {
	return hasRole(user.role, 'admin') || (hasRole(user.role, 'host') && ev.created_by === user.id);
}

export function slugify(title: string): string {
	const base = title
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60);
	return base || 'event';
}

/** Find a slug not already in use, appending -2, -3, … as needed. */
export async function uniqueSlug(db: D1Database, title: string, excludeId?: number): Promise<string> {
	const base = slugify(title);
	for (let i = 0; i < 50; i++) {
		const candidate = i === 0 ? base : `${base}-${i + 1}`;
		const row = await db
			.prepare('SELECT id FROM events WHERE slug = ?')
			.bind(candidate)
			.first<{ id: number }>();
		if (!row || row.id === excludeId) return candidate;
	}
	return `${base}-${Date.now()}`;
}

/**
 * Resolve a posted datetime to unix seconds. Prefers the JS-computed `unix`
 * field (correct local timezone); falls back to parsing the datetime-local
 * string when JS is unavailable.
 */
export function parseEventTime(unix: FormDataEntryValue | null, local: FormDataEntryValue | null): number | null {
	const n = Number(unix);
	if (Number.isFinite(n) && n > 0) return Math.floor(n);
	if (typeof local === 'string' && local) {
		const ms = Date.parse(local);
		if (Number.isFinite(ms)) return Math.floor(ms / 1000);
	}
	return null;
}

export interface EventInput {
	title: string;
	location: string | null;
	description_md: string;
	starts_at: number;
	ends_at: number | null;
	status: 'draft' | 'published';
}

/** Validate and normalize an event form submission. */
export function readEventForm(form: FormData): { ok: true; value: EventInput } | { ok: false; error: string } {
	const title = String(form.get('title') ?? '').trim();
	if (!title) return { ok: false, error: 'A title is required.' };

	const starts_at = parseEventTime(form.get('starts_at'), form.get('starts_at_local'));
	if (!starts_at) return { ok: false, error: 'A valid start date and time is required.' };

	const ends_at = parseEventTime(form.get('ends_at'), form.get('ends_at_local'));
	if (ends_at && ends_at < starts_at) return { ok: false, error: 'End time cannot be before the start time.' };

	const location = String(form.get('location') ?? '').trim() || null;
	const description_md = String(form.get('description_md') ?? '');
	const status = form.get('draft') ? 'draft' : 'published';

	return { ok: true, value: { title, location, description_md, starts_at, ends_at, status } };
}
