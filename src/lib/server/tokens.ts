// One-time, single-use sign-in tokens backing the email magic-link flow.
//
// Security model: the raw token is 256 bits of CSPRNG randomness, sent only in
// the emailed link. We persist just its SHA-256 hash, so a database leak can't
// be replayed into a login. Redemption is atomic (UPDATE ... RETURNING with a
// WHERE guard on consumed_at/expires_at), so a token works exactly once even
// under concurrent clicks.

const TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
const MAX_ACTIVE_PER_EMAIL = 3; // anti-spam: cap live links per address

function nowSeconds(): number {
	return Math.floor(Date.now() / 1000);
}

function toBase64Url(bytes: Uint8Array): string {
	let bin = '';
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toHex(buf: ArrayBuffer): string {
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** 32 bytes of CSPRNG randomness, URL-safe. This is what goes in the email. */
function generateRawToken(): string {
	return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** Hash a raw token for storage / lookup. */
export async function hashToken(raw: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
	return toHex(digest);
}

/**
 * Mint a login token for `email`, returning the raw token to embed in the link.
 * Enforces a soft per-email rate limit; returns null if the address already has
 * too many live tokens (caller should still show a generic "check your inbox").
 */
export async function createLoginToken(
	db: D1Database,
	email: string,
	requestIp: string | null
): Promise<string | null> {
	const addr = email.toLowerCase();

	const active = await db
		.prepare(
			`SELECT COUNT(*) AS n FROM login_tokens
			 WHERE email = ? AND consumed_at IS NULL AND expires_at > unixepoch()`
		)
		.bind(addr)
		.first<{ n: number }>();
	if ((active?.n ?? 0) >= MAX_ACTIVE_PER_EMAIL) return null;

	const raw = generateRawToken();
	const tokenHash = await hashToken(raw);
	await db
		.prepare(
			`INSERT INTO login_tokens (email, token_hash, expires_at, request_ip)
			 VALUES (?1, ?2, unixepoch() + ?3, ?4)`
		)
		.bind(addr, tokenHash, TOKEN_TTL_SECONDS, requestIp)
		.run();
	return raw;
}

/**
 * Atomically redeem a token. Returns the associated email on success, or null
 * if the token is unknown, already used, or expired. After a successful call
 * the token can never be redeemed again.
 */
export async function consumeLoginToken(db: D1Database, raw: string): Promise<string | null> {
	if (!raw) return null;
	const tokenHash = await hashToken(raw);
	const row = await db
		.prepare(
			`UPDATE login_tokens SET consumed_at = unixepoch()
			 WHERE token_hash = ?1 AND consumed_at IS NULL AND expires_at > unixepoch()
			 RETURNING email`
		)
		.bind(tokenHash)
		.first<{ email: string }>();
	return row?.email ?? null;
}

export type TokenState = 'valid' | 'used' | 'expired' | 'unknown';

/** Non-destructive check, used to render the confirm screen without burning the token. */
export async function peekLoginToken(db: D1Database, raw: string): Promise<TokenState> {
	if (!raw) return 'unknown';
	const tokenHash = await hashToken(raw);
	const row = await db
		.prepare('SELECT consumed_at, expires_at FROM login_tokens WHERE token_hash = ?')
		.bind(tokenHash)
		.first<{ consumed_at: number | null; expires_at: number }>();
	if (!row) return 'unknown';
	if (row.consumed_at != null) return 'used';
	if (row.expires_at <= nowSeconds()) return 'expired';
	return 'valid';
}

/** Best-effort cleanup of stale rows; cheap, run opportunistically on request. */
export async function pruneExpiredTokens(db: D1Database): Promise<void> {
	try {
		await db
			.prepare('DELETE FROM login_tokens WHERE expires_at < unixepoch() - 86400')
			.run();
	} catch (e) {
		console.error('prune login_tokens failed', e);
	}
}
