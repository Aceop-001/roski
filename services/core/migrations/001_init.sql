-- §7 migrations/001_init.sql — verbatim from the v2.3 spec.
CREATE TABLE blocks (number INTEGER PRIMARY KEY, hash TEXT NOT NULL UNIQUE, parent_hash TEXT NOT NULL,
  timestamp INTEGER NOT NULL, tx_count INTEGER NOT NULL, indexed_at INTEGER NOT NULL);

CREATE TABLE contracts (address TEXT PRIMARY KEY, display_name TEXT,
  name_source TEXT NOT NULL DEFAULT 'none' CHECK (name_source IN ('passport','token','explorer','none')),
  is_verified INTEGER NOT NULL DEFAULT 0, compiler_version TEXT, verified_at INTEGER, is_proxy INTEGER,
  creator TEXT, creation_tx TEXT, creation_block INTEGER,
  creation_status TEXT CHECK (creation_status IN ('confirmed','unresolved')),
  first_seen_block INTEGER, last_seen_block INTEGER,
  tx_count_indexed INTEGER NOT NULL DEFAULT 0, tx_count_explorer INTEGER,
  origin TEXT NOT NULL CHECK (origin IN ('seed_explorer','indexer','both')),
  seeded_at INTEGER, updated_at INTEGER NOT NULL,
  CHECK (address GLOB '0x[0-9a-f]*' AND length(address) = 42));

CREATE TABLE txs (hash TEXT PRIMARY KEY, block_number INTEGER NOT NULL REFERENCES blocks(number) ON DELETE CASCADE,
  tx_index INTEGER NOT NULL, from_addr TEXT NOT NULL, to_addr TEXT, status INTEGER,
  value_wei TEXT NOT NULL DEFAULT '0', created_contract TEXT, UNIQUE (block_number, tx_index));

CREATE TABLE passports (address TEXT PRIMARY KEY, token_id TEXT NOT NULL, owner TEXT, name TEXT,
  attested INTEGER NOT NULL DEFAULT 0, claimed_at INTEGER, revoked_at INTEGER,
  revocation_count INTEGER NOT NULL DEFAULT 0, last_synced_block INTEGER NOT NULL);

CREATE TABLE sync_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE gaps (id INTEGER PRIMARY KEY AUTOINCREMENT, from_block INTEGER NOT NULL, to_block INTEGER NOT NULL,
  reason TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);

CREATE INDEX idx_contracts_verified ON contracts(is_verified, tx_count_indexed DESC);
CREATE INDEX idx_contracts_active ON contracts(last_seen_block DESC);
CREATE INDEX idx_txs_to ON txs(to_addr, block_number DESC);
CREATE INDEX idx_txs_from ON txs(from_addr, block_number DESC);
CREATE INDEX idx_passports_owner ON passports(owner);
