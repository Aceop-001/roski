-- Nominate Tier: name proposals from RoskiDirectory, and one tier per contract (D-030).

CREATE TABLE proposals (address TEXT PRIMARY KEY, label TEXT NOT NULL, proposer TEXT NOT NULL,
  proposed_at INTEGER NOT NULL, block INTEGER NOT NULL,
  CHECK (address GLOB '0x[0-9a-f]*' AND length(address) = 42));

-- v_contract_full gains the directory columns; every existing column is unchanged.
-- Tier mirrors RoskiDirectory.tierOf: 3 attested passport · 2 owner-verified passport · 1 self-declared passport or
-- self-proposal · 0 proposal by someone else · NULL unnamed. Passport facts are claim-time (Claimed / Attested events).
DROP VIEW v_contract_full;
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
            ELSE 'none' END AS metadata_status,
       pr.label AS proposal_label, pr.proposer AS proposal_proposer, pr.block AS proposal_block,
       CASE WHEN p.address IS NOT NULL AND p.revoked_at IS NULL THEN
              CASE WHEN p.attested = 1 THEN 3 WHEN p.owner_verified = 1 THEN 2 ELSE 1 END
            WHEN pr.address IS NOT NULL THEN CASE WHEN pr.proposer = pr.address THEN 1 ELSE 0 END
            ELSE NULL END AS tier,
       CASE WHEN p.address IS NOT NULL AND p.revoked_at IS NULL THEN 'passport'
            WHEN pr.address IS NOT NULL                       THEN 'proposal'
            WHEN c.display_name IS NOT NULL                   THEN 'derived'
            ELSE NULL END AS tier_source,
       CASE WHEN p.address IS NOT NULL AND p.revoked_at IS NULL THEN p.name
            WHEN pr.address IS NOT NULL                       THEN pr.label
            ELSE c.display_name END AS directory_name
FROM contracts c
LEFT JOIN passports p ON p.address = c.address
LEFT JOIN proposals pr ON pr.address = c.address;
