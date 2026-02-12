// Shared email parsing + threading, used by both the mbox import script and the
// email-ingest Worker so historical and live messages are normalized identically.
import PostalMime from 'postal-mime';
import { sanitizeHtml, htmlToText } from './sanitize.js';

/**
 * @typedef {Object} NormalizedMessage
 * @property {string} message_id_hdr  RFC Message-ID (synthesized if absent)
 * @property {string} thread_id       deterministic thread grouping key
 * @property {string|null} in_reply_to
 * @property {string} subject
 * @property {string|null} from_name
 * @property {string} from_email
 * @property {number} sent_at         unix seconds
 * @property {string} body_text
 * @property {string|null} body_html_sanitized
 */

/** Strip Re:/Fwd:/[list] noise to a comparable subject core. */
export function normalizeSubject(subject) {
	return (subject || '')
		.replace(/^(\s*(re|fwd|fw|aw|sv)\s*:\s*)+/gi, '')
		.replace(/^\s*\[[^\]]*\]\s*/g, '')
		.trim()
		.toLowerCase();
}

/** Small stable hash → hex, for subject-based fallback thread ids. */
function hash(str) {
	let h = 5381;
	for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
	return 'subj-' + (h >>> 0).toString(16);
}

function firstMessageId(refs) {
	if (!refs) return null;
	const ids = Array.isArray(refs) ? refs : String(refs).split(/\s+/);
	const cleaned = ids.map((s) => s.trim()).filter(Boolean);
	return cleaned[0] ?? null;
}

/**
 * Decide the thread grouping key:
 *   1. root of the References chain (groups whole conversations), else
 *   2. the In-Reply-To target, else
 *   3. this message's own id (it starts a thread), else
 *   4. a hash of the normalized subject (last-resort for header-less mail).
 */
export function deriveThreadId(parsed, messageId) {
	const root = firstMessageId(parsed.references);
	if (root) return root;
	if (parsed.inReplyTo) return String(parsed.inReplyTo).trim();
	if (messageId) return messageId;
	return hash(normalizeSubject(parsed.subject));
}

/**
 * Parse a raw RFC822 message into a normalized record.
 * @param {ArrayBuffer|Uint8Array|string} raw
 * @returns {Promise<NormalizedMessage>}
 */
export async function parseMessage(raw) {
	const parsed = await new PostalMime().parse(raw);

	const messageId =
		(parsed.messageId && String(parsed.messageId).trim()) ||
		// Synthesize a stable id when the header is missing, from sender+date+subject.
		`<gen-${hash(
			(parsed.from?.address || '') + (parsed.date || '') + (parsed.subject || '')
		)}@local>`;

	const html = parsed.html ? sanitizeHtml(parsed.html) : null;
	const text =
		(parsed.text && parsed.text.trim()) || (parsed.html ? htmlToText(parsed.html) : '') || '';

	const dateMs = parsed.date ? Date.parse(parsed.date) : NaN;
	const sent_at = Number.isFinite(dateMs) ? Math.floor(dateMs / 1000) : Math.floor(Date.now() / 1000);

	return {
		message_id_hdr: messageId,
		thread_id: deriveThreadId(parsed, messageId),
		in_reply_to: parsed.inReplyTo ? String(parsed.inReplyTo).trim() : null,
		subject: (parsed.subject || '').slice(0, 500),
		from_name: parsed.from?.name || null,
		from_email: (parsed.from?.address || '').toLowerCase(),
		sent_at,
		body_text: text,
		body_html_sanitized: html
	};
}

/**
 * Insert a normalized message into D1, ignoring duplicates (by Message-ID).
 * Shared by import + ingest. Returns true if a new row was written.
 * @param {D1Database} db
 * @param {NormalizedMessage} m
 * @param {'import'|'ingest'} source
 */
export async function insertMessage(db, m, source) {
	const res = await db
		.prepare(
			`INSERT INTO messages
			 (message_id_hdr, thread_id, in_reply_to, subject, from_name, from_email, sent_at, body_text, body_html_sanitized, source)
			 VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)
			 ON CONFLICT(message_id_hdr) DO NOTHING`
		)
		.bind(
			m.message_id_hdr,
			m.thread_id,
			m.in_reply_to,
			m.subject,
			m.from_name,
			m.from_email,
			m.sent_at,
			m.body_text,
			m.body_html_sanitized,
			source
		)
		.run();
	return (res.meta?.changes ?? 0) > 0;
}
