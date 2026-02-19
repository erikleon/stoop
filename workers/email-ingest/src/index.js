// Cloudflare Email Worker: ingests new Google Group posts into the archive.
//
// Cloudflare Email Routing delivers each message addressed to the subscribed
// ingest address (e.g. archive@yourdomain) here. We verify the message really
// came from the group (DKIM/SPF + List-ID) before storing anything — an
// email-triggered write path is forgeable, so this gate is the security crux.
import { parseMessage, insertMessage } from '../../../shared/email.js';

/** Derive the group's List-ID host, e.g. myblock@googlegroups.com → myblock.googlegroups.com */
export function groupListHost(groupAddress) {
	const [local, domain] = String(groupAddress).toLowerCase().split('@');
	return local && domain ? `${local}.${domain}` : '';
}

/**
 * Is this a genuine, authenticated post from our Google Group?
 *  - List-ID header names our group, AND
 *  - Cloudflare's inbound Authentication-Results shows DKIM (or SPF) pass for
 *    googlegroups.com (Google signs group mail with d=googlegroups.com).
 */
export function isAuthenticGroupMail(headers, env) {
	const listId = (headers.get('list-id') || '').toLowerCase();
	const auth = (headers.get('authentication-results') || '').toLowerCase();

	const listHost = (env.GROUP_LIST_ID || groupListHost(env.GROUP_ADDRESS)).toLowerCase();
	const listOk = !!listHost && listId.includes(listHost);

	const dkimGroup = /dkim=pass[^;]*googlegroups\.com/.test(auth) || /dkim=pass/.test(auth);
	const spfPass = /spf=pass/.test(auth);

	return listOk && (dkimGroup || spfPass);
}

export default {
	/**
	 * @param {ForwardableEmailMessage} message
	 * @param {{ DB: D1Database, GROUP_ADDRESS: string, GROUP_LIST_ID?: string }} env
	 */
	async email(message, env) {
		// Reject oversized payloads outright (cheap abuse guard).
		if (message.rawSize > 2_000_000) {
			message.setReject('Message too large');
			return;
		}

		if (!isAuthenticGroupMail(message.headers, env)) {
			// Refuse spoofed / non-group mail; nothing is written.
			message.setReject('Not an authenticated message from the group');
			return;
		}

		try {
			const buf = await new Response(message.raw).arrayBuffer();
			const normalized = await parseMessage(buf);
			if (!normalized.from_email) {
				message.setReject('Unparseable sender');
				return;
			}
			await insertMessage(env.DB, normalized, 'ingest');
		} catch (err) {
			// Don't bounce on transient parse/DB errors; log for observability.
			console.error('ingest failed', err);
		}
	}
};
