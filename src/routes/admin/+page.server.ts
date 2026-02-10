import { fail } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { getDb, audit } from '$lib/server/db';
import type { Role, User } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

const ROLES: Role[] = ['user', 'host', 'admin'];

export const load: PageServerLoad = async (event) => {
	requireUser(event.locals, { role: 'admin' });
	const db = getDb(event);

	const pending = await db
		.prepare("SELECT * FROM users WHERE status = 'pending' ORDER BY created_at")
		.all<User>();
	const members = await db
		.prepare(
			"SELECT * FROM users WHERE status != 'pending' ORDER BY (role='admin') DESC, (role='host') DESC, email"
		)
		.all<User>();

	return { pending: pending.results, members: members.results };
};

/** Parse + validate a target user id from form data. */
function targetId(form: FormData): number | null {
	const id = Number(form.get('userId'));
	return Number.isInteger(id) && id > 0 ? id : null;
}

export const actions = {
	approve: async (event) => {
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const id = targetId(await event.request.formData());
		if (!id) return fail(400, { error: 'Bad request' });

		await db
			.prepare(
				"UPDATE users SET status='approved', approved_by=?, approved_at=unixepoch() WHERE id=? AND status!='approved'"
			)
			.bind(me.id, id)
			.run();
		await audit(db, me.id, 'user.approve', `user:${id}`);
		return { ok: true };
	},

	suspend: async (event) => {
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const id = targetId(await event.request.formData());
		if (!id) return fail(400, { error: 'Bad request' });
		if (id === me.id) return fail(400, { error: "You can't suspend your own account." });

		await db.prepare("UPDATE users SET status='suspended' WHERE id=?").bind(id).run();
		await audit(db, me.id, 'user.suspend', `user:${id}`);
		return { ok: true };
	},

	reinstate: async (event) => {
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const id = targetId(await event.request.formData());
		if (!id) return fail(400, { error: 'Bad request' });

		await db
			.prepare(
				"UPDATE users SET status='approved', approved_by=?, approved_at=unixepoch() WHERE id=?"
			)
			.bind(me.id, id)
			.run();
		await audit(db, me.id, 'user.reinstate', `user:${id}`);
		return { ok: true };
	},

	setRole: async (event) => {
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const form = await event.request.formData();
		const id = targetId(form);
		const role = String(form.get('role') ?? '') as Role;
		if (!id || !ROLES.includes(role)) return fail(400, { error: 'Bad request' });
		if (id === me.id && role !== 'admin') {
			return fail(400, { error: "You can't remove your own admin role." });
		}

		// Never leave the block without an admin.
		if (role !== 'admin') {
			const admins = await db
				.prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin'")
				.first<{ n: number }>();
			const target = await db
				.prepare('SELECT role FROM users WHERE id=?')
				.bind(id)
				.first<{ role: Role }>();
			if (target?.role === 'admin' && (admins?.n ?? 0) <= 1) {
				return fail(400, { error: 'There must be at least one admin.' });
			}
		}

		await db.prepare('UPDATE users SET role=? WHERE id=?').bind(role, id).run();
		await audit(db, me.id, 'user.role', `user:${id}`, { role });
		return { ok: true };
	},

	remove: async (event) => {
		// Only pending (never-approved) accounts can be deleted, to avoid orphaning content.
		const me = requireUser(event.locals, { role: 'admin' });
		const db = getDb(event);
		const id = targetId(await event.request.formData());
		if (!id) return fail(400, { error: 'Bad request' });

		await db.prepare("DELETE FROM users WHERE id=? AND status='pending'").bind(id).run();
		await audit(db, me.id, 'user.remove', `user:${id}`);
		return { ok: true };
	}
} satisfies Actions;
