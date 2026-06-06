#!/usr/bin/env node
// Interactive setup for forking this template into your own neighborhood site.
//
// Usage:
//   node scripts/setup.mjs   (or `npm run setup`)
//
// Collects a handful of values and rewrites config files in place via surgical
// string replacement. The config files contain JSONC comments, so we never
// JSON.parse/stringify them — we replace only the specific values, preserving
// comments and formatting. Every edit is idempotent: re-running is safe.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Current values shipped with the template (the anchors we replace).
const CURRENT = {
	siteName: 'The Block',
	siteEmoji: '🏡',
	groupAddress: 'your-group@googlegroups.com',
	origin: 'https://example.org',
	mailFrom: 'The Block <login@example.org>'
};

/** Derive a Cloudflare-safe slug from the site name. */
function slugify(name) {
	return name
		.toLowerCase()
		.trim()
		.replace(/\s+/g, '-')
		.replace(/[^a-z0-9-]/g, '')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
}

/** Read file, replace every exact anchor, write back. Warns if anchor missing. */
async function patch(relPath, replacements) {
	const path = join(ROOT, relPath);
	let text;
	try {
		text = await readFile(path, 'utf8');
	} catch {
		console.warn(`  ! skipped ${relPath} (not found)`);
		return;
	}
	let changed = false;
	for (const [oldExact, newValue] of replacements) {
		if (oldExact === newValue) continue;
		if (text.includes(oldExact)) {
			text = text.replaceAll(oldExact, newValue);
			changed = true;
		} else {
			console.warn(`  ! anchor not found in ${relPath}: ${oldExact}`);
		}
	}
	if (changed) {
		await writeFile(path, text, 'utf8');
		console.log(`  ✓ updated ${relPath}`);
	} else {
		console.log(`  – no changes for ${relPath}`);
	}
}

async function main() {
	const rl = createInterface({ input: process.stdin, output: process.stdout });

	// Hit enter to keep the shown default.
	const ask = async (label, current) => {
		const answer = (await rl.question(`${label} [${current}]: `)).trim();
		return answer || current;
	};

	try {
		console.log('\n🏡  Block site setup');
		console.log("Let's personalize this template for your neighborhood.");
		console.log('Press enter to keep the current value shown in [brackets].\n');

		const siteName = await ask('Site name', CURRENT.siteName);
		const siteEmoji = await ask('Site emoji', CURRENT.siteEmoji);
		const groupAddress = await ask('Google Group address', CURRENT.groupAddress);
		const origin = await ask('Production origin URL', CURRENT.origin);
		const mailFrom = await ask('From address for sign-in emails (MAIL_FROM)', CURRENT.mailFrom);

		const slug = slugify(siteName) || 'block';
		const renameAns = (
			await rl.question(`Rename Cloudflare resources from 'block-site' to '${slug}-...'? (y/N): `)
		)
			.trim()
			.toLowerCase();
		const rename = renameAns === 'y' || renameAns === 'yes';
		const dbName = rename ? `${slug}-db` : 'block-site-db';

		console.log('\nApplying changes …');

		// src/lib/config.ts — branding values.
		await patch('src/lib/config.ts', [
			[`export const SITE_NAME = '${CURRENT.siteName}';`, `export const SITE_NAME = '${siteName}';`],
			[`export const SITE_EMOJI = '${CURRENT.siteEmoji}';`, `export const SITE_EMOJI = '${siteEmoji}';`]
		]);

		// wrangler.jsonc — vars + optional resource rename.
		{
			const reps = [
				[`"GROUP_ADDRESS": "${CURRENT.groupAddress}"`, `"GROUP_ADDRESS": "${groupAddress}"`],
				[`"ORIGIN": "${CURRENT.origin}"`, `"ORIGIN": "${origin}"`],
				[`"MAIL_FROM": "${CURRENT.mailFrom}"`, `"MAIL_FROM": "${mailFrom}"`]
			];
			if (rename) {
				reps.push([`"name": "block-site"`, `"name": "${slug}-site"`]);
				reps.push([`"database_name": "block-site-db"`, `"database_name": "${dbName}"`]);
				// Comment line referencing the create command (optional, keeps it accurate).
				reps.push([
					`wrangler d1 create block-site-db`,
					`wrangler d1 create ${dbName}`
				]);
			}
			await patch('wrangler.jsonc', reps);
		}

		// workers/email-ingest/wrangler.jsonc — group address + optional rename.
		{
			const reps = [
				[`"GROUP_ADDRESS": "${CURRENT.groupAddress}"`, `"GROUP_ADDRESS": "${groupAddress}"`]
			];
			if (rename) {
				reps.push([`"name": "block-email-ingest"`, `"name": "${slug}-email-ingest"`]);
				reps.push([`"database_name": "block-site-db"`, `"database_name": "${dbName}"`]);
			}
			await patch('workers/email-ingest/wrangler.jsonc', reps);
		}

		// package.json — optional name + db:migrate scripts (surgical, preserve formatting).
		if (rename) {
			await patch('package.json', [
				[`"name": "block-site"`, `"name": "${slug}-site"`],
				[
					`wrangler d1 migrations apply block-site-db --local`,
					`wrangler d1 migrations apply ${dbName} --local`
				],
				[
					`wrangler d1 migrations apply block-site-db --remote`,
					`wrangler d1 migrations apply ${dbName} --remote`
				]
			]);
		}

		console.log('\n✅  Done. Next steps:\n');
		console.log(`  1. Create the D1 database:`);
		console.log(`       npx wrangler d1 create ${dbName}`);
		console.log(`     Copy the printed "database_id" into BOTH wrangler.jsonc files`);
		console.log(`     (wrangler.jsonc and workers/email-ingest/wrangler.jsonc),`);
		console.log(`     replacing REPLACE_WITH_D1_DATABASE_ID.\n`);
		console.log(`  2. Apply migrations:`);
		console.log(`       npm run db:migrate:remote\n`);
		console.log(`  3. Set secrets (via \`npx wrangler secret put <NAME>\` or the dashboard):`);
		console.log(`       AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, RESEND_API_KEY, BOOTSTRAP_ADMINS\n`);
		console.log(`  4. Deploy:`);
		console.log(`       npm run deploy`);
		console.log(`       npm run deploy:ingest\n`);
	} finally {
		rl.close();
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
