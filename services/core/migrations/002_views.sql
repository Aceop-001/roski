-- §7 views + the one column v_contract_full needs (D-009).

-- Claim-time ownerVerified from the Claimed event (§6.8); NULL until passport sync (M7) has seen one.
ALTER TABLE passports ADD COLUMN owner_verified INTEGER;

-- Per address, activity inside the indexed window only. first_indexed_block is the first block *in our window*
-- where the address was active — not its first-ever activity (§7, Appendix A row 15).
CREATE VIEW v_activity AS
SELECT a.address, a.tx_count_window, a.last_active_block,
       b.timestamp AS last_active_at,          -- NULL once that block is pruned (§10)
       a.first_indexed_block
FROM (SELECT t.to_addr             AS address,
             COUNT(*)              AS tx_count_window,
             MAX(t.block_number)   AS last_active_block,
             MIN(t.block_number)   AS first_indexed_block
      FROM txs t
      WHERE t.to_addr IS NOT NULL
        AND t.block_number >= (SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'window_start_block')
      GROUP BY t.to_addr) a
LEFT JOIN blocks b ON b.number = a.last_active_block;

CREATE VIEW v_contract_full AS
SELECT c.*,
       p.token_id, p.owner AS passport_owner, p.name AS passport_name, p.attested,
       p.claimed_at, p.revoked_at, p.revocation_count, p.owner_verified,
       CASE WHEN p.address IS NULL        THEN 'unclaimed'
            WHEN p.revoked_at IS NOT NULL THEN 'revoked'
            ELSE 'claimed' END AS identity_status,
       CASE WHEN p.address IS NOT NULL AND p.revoked_at IS NULL AND p.owner_verified = 1
            THEN 1 ELSE 0 END AS ownership_verified,
       CASE WHEN c.is_verified = 1          THEN 'verified'
            WHEN c.display_name IS NOT NULL THEN 'named'
            ELSE 'none' END AS metadata_status
FROM contracts c
LEFT JOIN passports p ON p.address = c.address;
