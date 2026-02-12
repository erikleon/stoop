import { requireUser } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 20;

/** Turn free-text into a safe FTS5 MATCH expression (quoted tokens, AND-ed). */
function buildFtsQuery(q: string): string {
	const tokens = q.match(/[\p{L}\p{N}]+/gu) ?? [];
	return tokens
		.slice(0, 12)
		.map((t) => `"${t}"`)
		.join(' ');
}

const escapeHtml = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Sentinels marking match highlights inside snippet() output. We escape the
// surrounding (untrusted) email text first, then swap these for <mark> tags.
const MARK_A = String.fromCharCode(1);
const MARK_B = String.fromCharCode(2);

interface SearchRow {
	id: number;
	thread_id: string;
	subject: string;
	from_name: string | null;
	from_email: string;
	sent_at: number;
	snippet: string;
}

interface BrowseRow {
	id: number;
	thread_id: string;
	subject: string;
	from_name: string | null;
	from_email: string;
	sent_at: number;
}

function toUnix(d: string | null): number | null {
	if (!d) return null;
	const ms = Date.parse(d);
	return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

export const load: PageServerLoad = async (event) => {
	requireUser(event.locals);
	const db = getDb(event);
	const url = event.url;

	const q = (url.searchParams.get('q') ?? '').trim();
	const from = (url.searchParams.get('from') ?? '').trim().toLowerCase();
	const after = toUnix(url.searchParams.get('after'));
	const before = toUnix(url.searchParams.get('before'));
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const offset = (page - 1) * PAGE_SIZE;

	const filters: string[] = [];
	const binds: (string | number)[] = [];
	if (from) {
		filters.push('m.from_email = ?');
		binds.push(from);
	}
	if (after !== null) {
		filters.push('m.sent_at >= ?');
		binds.push(after);
	}
	if (before !== null) {
		filters.push('m.sent_at <= ?');
		binds.push(before + 86399); // inclusive end-of-day
	}
	const filterSql = filters.length ? ' AND ' + filters.join(' AND ') : '';

	let results: Array<SearchRow | BrowseRow> = [];
	let mode: 'search' | 'browse' = 'browse';

	const match = q ? buildFtsQuery(q) : '';
	if (match) {
		mode = 'search';
		const rows = await db
			.prepare(
				`SELECT m.id, m.thread_id, m.subject, m.from_name, m.from_email, m.sent_at,
					snippet(messages_fts, -1, '${MARK_A}', '${MARK_B}', '…', 14) AS snippet
				 FROM messages_fts JOIN messages m ON m.id = messages_fts.rowid
				 WHERE messages_fts MATCH ?1${filterSql}
				 ORDER BY bm25(messages_fts) LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}`
			)
			.bind(match, ...binds)
			.all<SearchRow>();
		results = rows.results;
	} else {
		const where = filters.length ? 'WHERE ' + filters.join(' AND ') : '';
		const rows = await db
			.prepare(
				`SELECT m.id, m.thread_id, m.subject, m.from_name, m.from_email, m.sent_at
				 FROM messages m ${where}
				 ORDER BY m.sent_at DESC LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}`
			)
			.bind(...binds)
			.all<BrowseRow>();
		results = rows.results;
	}

	const hasNext = results.length > PAGE_SIZE;
	if (hasNext) results = results.slice(0, PAGE_SIZE);

	// Escape untrusted email text, then convert highlight sentinels to <mark>.
	const items = results.map((r) => ({
		...r,
		snippetHtml:
			'snippet' in r && r.snippet
				? escapeHtml(r.snippet)
						.split(MARK_A)
						.join('<mark>')
						.split(MARK_B)
						.join('</mark>')
				: null
	}));

	return {
		items,
		mode,
		query: { q, from, after: url.searchParams.get('after') ?? '', before: url.searchParams.get('before') ?? '' },
		page,
		hasNext
	};
};
