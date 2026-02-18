#!/usr/bin/env node
// Import a Google Takeout .mbox export of the neighborhood Google Group into D1.
//
// Usage:
//   node scripts/import-mbox.mjs <file.mbox> [options]
//
// Options:
//   --out <path>        Where to write the generated SQL (default: data/import.sql)
//   --seed-members      Also emit INSERTs adding distinct senders to the allowlist
//                       (status='pending', so admins approve them in bulk).
//   --apply <local|remote>  Run `wrangler d1 execute` on the generated SQL.
//
// The script reuses shared/email.js so historical messages are parsed, threaded,
// and sanitized identically to live ingest. Output is idempotent: re-running
// skips messages already present (ON CONFLICT(message_id_hdr) DO NOTHING).

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseMessage } from '../shared/email.js';

const DB_NAME = 'block-site-db';

function parseArgs(argv) {
	const args = { file: null, out: 'data/import.sql', seedMembers: false, apply: null };
	const rest = argv.slice(2);
	for (let i = 0; i < rest.length; i++) {
		const a = rest[i];
		if (a === '--out') args.out = rest[++i];
		else if (a === '--seed-members') args.seedMembers = true;
		else if (a === '--apply') args.apply = rest[++i];
		else if (!a.startsWith('--')) args.file = a;
	}
	return args;
}

/** Split an mbox into raw RFC822 messages on "From " separator lines. */
function splitMbox(text) {
	const parts = text.split(/^From .*$/m);
	return parts
		.map((p) => p.replace(/^\r?\n/, '')) // drop leading blank line after separator
		.map((p) => p.replace(/^>(>*From )/gm, '$1')) // unescape mbox ">From "
		.map((p) => p.trim())
		.filter((p) => p.length > 0);
}

const sqlStr = (v) => (v == null ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);

function messageInsert(m) {
	return (
		`INSERT INTO messages (message_id_hdr, thread_id, in_reply_to, subject, from_name, from_email, sent_at, body_text, body_html_sanitized, source) VALUES (` +
		[
			sqlStr(m.message_id_hdr),
			sqlStr(m.thread_id),
			sqlStr(m.in_reply_to),
			sqlStr(m.subject),
			sqlStr(m.from_name),
			sqlStr(m.from_email),
			m.sent_at,
			sqlStr(m.body_text),
			sqlStr(m.body_html_sanitized),
			`'import'`
		].join(', ') +
		`) ON CONFLICT(message_id_hdr) DO NOTHING;`
	);
}

async function main() {
	const args = parseArgs(process.argv);
	if (!args.file) {
		console.error('Usage: node scripts/import-mbox.mjs <file.mbox> [--out path] [--seed-members] [--apply local|remote]');
		process.exit(1);
	}

	console.log(`Reading ${args.file} …`);
	const raw = await readFile(args.file, 'utf8');
	const rawMessages = splitMbox(raw);
	console.log(`Found ${rawMessages.length} raw messages. Parsing …`);

	const lines = [];
	const senders = new Map(); // email -> name
	let ok = 0;
	let failed = 0;

	for (let i = 0; i < rawMessages.length; i++) {
		try {
			const m = await parseMessage(rawMessages[i]);
			if (!m.from_email) {
				failed++;
				continue;
			}
			lines.push(messageInsert(m));
			if (!senders.has(m.from_email)) senders.set(m.from_email, m.from_name);
			ok++;
		} catch (e) {
			failed++;
			console.warn(`  ! message ${i + 1} failed to parse: ${e.message}`);
		}
		if ((i + 1) % 250 === 0) console.log(`  …${i + 1}/${rawMessages.length}`);
	}

	if (args.seedMembers) {
		lines.push('');
		lines.push('-- Allowlist seed: senders enter as pending for admin approval.');
		for (const [email, name] of senders) {
			lines.push(
				`INSERT INTO users (email, name) VALUES (${sqlStr(email)}, ${sqlStr(name)}) ON CONFLICT(email) DO NOTHING;`
			);
		}
	}

	const sql = lines.join('\n') + '\n';
	await mkdir(dirname(args.out), { recursive: true });
	await writeFile(args.out, sql, 'utf8');

	console.log(`\nParsed ${ok} messages (${failed} skipped) from ${senders.size} senders.`);
	console.log(`Wrote SQL → ${args.out}`);

	if (args.apply) {
		const flag = args.apply === 'remote' ? '--remote' : '--local';
		console.log(`\nApplying to D1 (${flag}) …`);
		const res = spawnSync(
			'npx',
			['wrangler', 'd1', 'execute', DB_NAME, flag, `--file=${args.out}`, '--yes'],
			{ stdio: 'inherit' }
		);
		process.exit(res.status ?? 0);
	} else {
		console.log(`\nNext: npx wrangler d1 execute ${DB_NAME} --local --file=${args.out}`);
		console.log(`(use --remote to load the live database)`);
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
