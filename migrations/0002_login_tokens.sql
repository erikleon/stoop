-- Magic-link sign-in for members without a Google account.
--
-- We store only the SHA-256 hash of each one-time token, never the raw value
-- (the raw token lives only in the emailed link). Tokens are single-use and
-- short-lived; `consumed_at` is set atomically when redeemed.
CREATE TABLE login_tokens (
	id          INTEGER PRIMARY KEY,
	email       TEXT    NOT NULL,                       -- lowercased recipient
	token_hash  TEXT    NOT NULL UNIQUE,                -- hex sha256 of the raw token
	expires_at  INTEGER NOT NULL,                       -- unix seconds
	consumed_at INTEGER,                                -- null until redeemed
	request_ip  TEXT,                                   -- best-effort, for abuse triage
	created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX idx_login_tokens_email   ON login_tokens(email);
CREATE INDEX idx_login_tokens_expires ON login_tokens(expires_at);
