CREATE TABLE IF NOT EXISTS accounts (
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  picture TEXT NOT NULL DEFAULT '',
  refresh_token_enc TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, email)
);
