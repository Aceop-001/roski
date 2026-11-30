-- RoskiEndorse: one row per (target, endorser), the latest event wins. active = 0 after a revoke; a re-endorse sets it back.
-- active_wallet is fixed when the endorsement is applied, so the weight does not fade when the 72 h tx window is pruned.

CREATE TABLE endorsements (target TEXT NOT NULL, endorser TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0, 1)),
  block INTEGER NOT NULL, log_index INTEGER NOT NULL, tx TEXT NOT NULL, at INTEGER NOT NULL,
  active_wallet INTEGER NOT NULL DEFAULT 0 CHECK (active_wallet IN (0, 1)),
  PRIMARY KEY (target, endorser),
  CHECK (target GLOB '0x[0-9a-f]*' AND length(target) = 42 AND endorser GLOB '0x[0-9a-f]*' AND length(endorser) = 42));
CREATE INDEX idx_endorsements_endorser ON endorsements(endorser);
CREATE INDEX idx_endorsements_target_active ON endorsements(target, active);

-- An endorser is weighted when they have at least one indexed transaction of their own that calls or creates a contract
-- in the registry, not counting calls to RoskiEndorse itself (otherwise the endorsement would weight itself).
CREATE VIEW v_endorsement_weighted AS
SELECT e.*,
       CASE WHEN e.active_wallet = 1 OR EXISTS (
              SELECT 1 FROM txs t JOIN contracts c ON c.address = coalesce(t.to_addr, t.created_contract)
              WHERE t.from_addr = e.endorser
                AND coalesce(t.to_addr, '') IS NOT (SELECT value FROM sync_state WHERE key = 'endorse_address'))
            THEN 1 ELSE 0 END AS weighted
FROM endorsements e;

CREATE VIEW v_endorse_counts AS
SELECT target AS address, count(*) AS endorsements, sum(weighted) AS endorsements_weighted, max(at) AS last_endorsed_at
FROM v_endorsement_weighted WHERE active = 1 GROUP BY target;
