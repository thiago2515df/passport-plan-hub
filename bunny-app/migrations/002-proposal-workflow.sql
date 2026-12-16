-- In the new database only. The CRM and the pilot tables are not dependencies.
CREATE TABLE IF NOT EXISTS proposal_versions (
  proposal_id TEXT NOT NULL REFERENCES bunny_proposals(id),
  revision INTEGER NOT NULL CHECK (revision > 0),
  author_id TEXT NOT NULL REFERENCES proposal_staff(user_id),
  private_payload TEXT NOT NULL CHECK (json_valid(private_payload)),
  public_snapshot TEXT CHECK (public_snapshot IS NULL OR json_valid(public_snapshot)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (proposal_id, revision)
);
CREATE TABLE IF NOT EXISTS proposal_publications (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  token_digest TEXT NOT NULL UNIQUE CHECK (length(token_digest) = 64),
  published_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > published_at),
  revoked_at INTEGER CHECK (revoked_at IS NULL OR revoked_at >= published_at),
  FOREIGN KEY (proposal_id, revision) REFERENCES proposal_versions(proposal_id, revision),
  UNIQUE (id, proposal_id, revision)
);
CREATE INDEX IF NOT EXISTS proposal_publications_lifecycle ON proposal_publications(proposal_id, expires_at);
CREATE TABLE IF NOT EXISTS proposal_acceptances (
  proposal_id TEXT PRIMARY KEY,
  publication_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  option_id TEXT NOT NULL,
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  accepted_at INTEGER NOT NULL,
  FOREIGN KEY (publication_id, proposal_id, revision) REFERENCES proposal_publications(id, proposal_id, revision)
);
CREATE TABLE IF NOT EXISTS proposal_private_files (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL REFERENCES bunny_proposals(id),
  uploaded_by TEXT NOT NULL REFERENCES proposal_staff(user_id),
  storage_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_count INTEGER NOT NULL CHECK (byte_count > 0 AND byte_count <= 20971520),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS proposal_private_files_parent ON proposal_private_files(proposal_id);
CREATE TABLE IF NOT EXISTS proposal_workspace_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL CHECK (json_valid(value_json)),
  updated_by TEXT NOT NULL REFERENCES proposal_staff(user_id),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS seller_proposal_permissions (
  user_id TEXT NOT NULL REFERENCES proposal_staff(user_id),
  permission TEXT NOT NULL,
  PRIMARY KEY (user_id, permission)
);
CREATE TABLE IF NOT EXISTS seller_proposal_commissions (
  seller_id TEXT NOT NULL REFERENCES proposal_staff(user_id),
  service TEXT NOT NULL CHECK (service IN ('air','bus','hotel')),
  kind TEXT NOT NULL CHECK (kind IN ('fixed','percent')),
  amount INTEGER NOT NULL CHECK (amount >= 0 AND (kind <> 'percent' OR amount <= 10000)),
  PRIMARY KEY (seller_id, service)
);
CREATE TABLE IF NOT EXISTS proposal_audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES proposal_staff(user_id),
  proposal_id TEXT REFERENCES bunny_proposals(id),
  event_type TEXT NOT NULL,
  occurred_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS proposal_audit_history ON proposal_audit_events(proposal_id, occurred_at);
