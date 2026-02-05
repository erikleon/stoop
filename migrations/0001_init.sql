-- Neighborhood block site — initial schema (Cloudflare D1 / SQLite)

-- ── Members ────────────────────────────────────────────────────────────────
-- Identity comes from Google OAuth (google_sub). Access is gated by status;
-- privileges by role. New sign-ins land as ('user','pending').
CREATE TABLE users (
	id            INTEGER PRIMARY KEY,
	google_sub    TEXT UNIQUE,                 -- Google subject id; null until first OAuth login
	email         TEXT NOT NULL UNIQUE,        -- lowercased
	name          TEXT,
	avatar_url    TEXT,
	role          TEXT NOT NULL DEFAULT 'user'    CHECK (role   IN ('admin','host','user')),
	status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','suspended')),
	created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
	approved_by   INTEGER REFERENCES users(id),
	approved_at   INTEGER
);
CREATE INDEX idx_users_status ON users(status);

-- ── Events ─────────────────────────────────────────────────────────────────
CREATE TABLE events (
	id              INTEGER PRIMARY KEY,
	slug            TEXT NOT NULL UNIQUE,
	title           TEXT NOT NULL,
	description_md  TEXT NOT NULL DEFAULT '',
	location        TEXT,
	starts_at       INTEGER NOT NULL,          -- unix seconds (UTC)
	ends_at         INTEGER,
	status          TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published','cancelled')),
	cover_image_key TEXT,
	created_by      INTEGER NOT NULL REFERENCES users(id),
	created_at      INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_events_starts_at ON events(starts_at);
CREATE INDEX idx_events_created_by ON events(created_by);

CREATE TABLE event_rsvps (
	event_id     INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
	user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	response     TEXT NOT NULL CHECK (response IN ('going','maybe','no')),
	guests_count INTEGER NOT NULL DEFAULT 0 CHECK (guests_count >= 0),
	comment      TEXT,
	updated_at   INTEGER NOT NULL DEFAULT (unixepoch()),
	PRIMARY KEY (event_id, user_id)
);

-- ── Archive (Google Group messages) ────────────────────────────────────────
CREATE TABLE messages (
	id                  INTEGER PRIMARY KEY,    -- rowid; referenced by FTS content_rowid
	message_id_hdr      TEXT NOT NULL UNIQUE,   -- RFC Message-ID; dedupe key
	thread_id           TEXT NOT NULL,          -- resolved root id (Message-ID of root or normalized subject hash)
	in_reply_to         TEXT,
	subject             TEXT NOT NULL DEFAULT '',
	from_name           TEXT,
	from_email          TEXT NOT NULL DEFAULT '',
	sent_at             INTEGER NOT NULL,       -- unix seconds
	body_text           TEXT NOT NULL DEFAULT '',
	body_html_sanitized TEXT,                   -- sanitized HTML; rendering is opt-in
	source              TEXT NOT NULL DEFAULT 'import' CHECK (source IN ('import','ingest')),
	created_at          INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_messages_thread ON messages(thread_id, sent_at);
CREATE INDEX idx_messages_sent_at ON messages(sent_at);
CREATE INDEX idx_messages_from ON messages(from_email);

-- Full-text search over subject + body, external-content table mirroring `messages`.
CREATE VIRTUAL TABLE messages_fts USING fts5(
	subject,
	body_text,
	content='messages',
	content_rowid='id',
	tokenize='porter unicode61'
);

-- Keep the FTS index in sync with the content table.
CREATE TRIGGER messages_ai AFTER INSERT ON messages BEGIN
	INSERT INTO messages_fts(rowid, subject, body_text)
	VALUES (new.id, new.subject, new.body_text);
END;
CREATE TRIGGER messages_ad AFTER DELETE ON messages BEGIN
	INSERT INTO messages_fts(messages_fts, rowid, subject, body_text)
	VALUES ('delete', old.id, old.subject, old.body_text);
END;
CREATE TRIGGER messages_au AFTER UPDATE ON messages BEGIN
	INSERT INTO messages_fts(messages_fts, rowid, subject, body_text)
	VALUES ('delete', old.id, old.subject, old.body_text);
	INSERT INTO messages_fts(rowid, subject, body_text)
	VALUES (new.id, new.subject, new.body_text);
END;

-- ── Audit log (admin actions) ──────────────────────────────────────────────
CREATE TABLE audit_log (
	id            INTEGER PRIMARY KEY,
	actor_user_id INTEGER REFERENCES users(id),
	action        TEXT NOT NULL,                -- e.g. 'user.approve', 'user.role', 'event.delete', 'message.redact'
	target        TEXT,                         -- human-readable target ref
	metadata_json TEXT,
	created_at    INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_audit_created_at ON audit_log(created_at);
