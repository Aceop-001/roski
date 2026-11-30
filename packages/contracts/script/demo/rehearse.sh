#!/usr/bin/env bash
# Deploy and claim every manifest entry, one burner and one entry at a time.
# Stops at the first failure. Local anvil is the intended target. Chain 1990 is refused
# unless ROSKI_MAINNET_APPROVED=1 (the Solidity script enforces the same rule).
#
# commitHash: `git rev-parse HEAD` is a 20-byte SHA-1. It is left-aligned into a bytes32,
# which is Solidity bytes32(bytes20(sha)): the SHA-1 occupies the high 20 bytes and the low
# 12 bytes are zero. Set COMMIT_HASH yourself to override. Keys are read from the environment
# and are never printed.
#
# Required:
#   PASSPORT_ADDRESS
#   HOLDER_ADDRESS
#   BURNER_KEY_0 .. BURNER_KEY_9
# Optional:
#   RPC_URL     default http://127.0.0.1:8545
#   COMMIT_HASH default encoding of git HEAD, as above
#   LOG_FILE    write the rehearsal table here (no keys)
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT/packages/contracts"

RPC_URL=${RPC_URL:-http://127.0.0.1:8545}

: "${PASSPORT_ADDRESS:?PASSPORT_ADDRESS is required}"
: "${HOLDER_ADDRESS:?HOLDER_ADDRESS is required}"

if [[ -z ${COMMIT_HASH:-} ]]; then
  sha=$(git -C "$ROOT" rev-parse HEAD)
  if [[ ${#sha} -ne 40 ]]; then
    echo "expected a 40-character git SHA-1, got ${#sha} characters" >&2
    exit 1
  fi
  COMMIT_HASH="0x${sha}000000000000000000000000"
fi
export COMMIT_HASH

chain=$(cast chain-id --rpc-url "$RPC_URL")
if [[ $chain == "1990" && ${ROSKI_MAINNET_APPROVED:-} != "1" && ${ROSKI_MAINNET_APPROVED:-} != "true" ]]; then
  echo "refusing chain 1990 without ROSKI_MAINNET_APPROVED=1" >&2
  exit 1
fi

rows=$ROOT/packages/contracts/script/demo/.rehearsal-rows.tsv
: >"$rows"

for wallet in 0 1 2 3 4 5 6 7 8 9; do
  key_var=BURNER_KEY_$wallet
  if [[ -z ${!key_var:-} ]]; then
    echo "$key_var is not set" >&2
    exit 1
  fi
  export BURNER_KEY="${!key_var}"
  for entry in 0 1 2 3 4; do
    echo "deploy wallet $wallet entry $entry" >&2
    if ! WALLET_INDEX=$wallet ENTRY_INDEX=$entry \
      forge script script/demo/DeployDemoEntry.s.sol \
        --rpc-url "$RPC_URL" \
        --broadcast \
        --non-interactive \
        >"$ROOT/packages/contracts/script/demo/.forge-last.log" 2>&1; then
      # Drop anything that looks like a 32-byte key before showing the failure.
      sed -E 's/0x[0-9a-fA-F]{64}/0x[redacted]/g' "$ROOT/packages/contracts/script/demo/.forge-last.log" >&2
      exit 1
    fi
    python3 - "$wallet" "$entry" "$chain" "$rows" <<'PY'
import json, sys
wallet, entry, chain, rows = sys.argv[1:]
path = f"broadcast/DeployDemoEntry.s.sol/{chain}/run-latest.json"
doc = json.load(open(path))
receipts = doc["receipts"]
if len(receipts) != 2:
    raise SystemExit(f"expected 2 receipts, got {len(receipts)}")
deploy_gas = int(receipts[0]["gasUsed"], 16)
claim_gas = int(receipts[1]["gasUsed"], 16)
deployed = receipts[0]["contractAddress"]
text = open("script/demo/.forge-last.log").read().splitlines()
fields = {}
grab = False
for line in text:
    stripped = line.strip()
    if stripped == "RESULT":
        grab = True
        fields = {}
        continue
    if not grab:
        continue
    if stripped.startswith("##") or stripped.startswith("=") or stripped == "":
        if fields:
            grab = False
        continue
    parts = stripped.split(None, 1)
    if len(parts) == 2:
        fields[parts[0]] = parts[1]
expected = fields["expected"]
verified = fields["ownerVerified"]
actual = "owner-verified" if verified == "1" else "self-declared"
if actual != expected:
    raise SystemExit(f"tier mismatch for {fields.get('name')}: {actual} != {expected}")
with open(rows, "a") as fh:
    fh.write("\t".join([
        fields["wallet"], fields["contract"], fields["name"], expected, actual,
        str(deploy_gas), str(claim_gas), deployed,
    ]) + "\n")
print(f"ok {fields['name']} {actual} deploy={deploy_gas} claim={claim_gas}")
PY
  done
done

if [[ -n ${LOG_FILE:-} ]]; then
  python3 - "$rows" "$LOG_FILE" "$COMMIT_HASH" "$chain" <<'PY'
import sys
rows, log_file, commit_hash, chain = sys.argv[1:]
lines = [ln.rstrip("\n").split("\t") for ln in open(rows) if ln.strip()]
total = 0
body = []
body.append("Roski team demo anvil rehearsal")
body.append(f"chainId {chain}")
body.append(f"commitHash {commit_hash}")
body.append("commitHash encoding: 20-byte git SHA-1 left-aligned in bytes32 (bytes32(bytes20(sha))); low 12 bytes are zero.")
body.append("gasUsed is the transaction receipt gas, including the 21,000 intrinsic.")
body.append("No private keys are recorded.")
body.append("")
header = f"{'wallet':<6} {'contract':<24} {'name':<24} {'expected':<16} {'actual':<16} {'deploy':>10} {'claim':>10}"
body.append(header)
for w, contract, name, expected, actual, deploy, claim, _addr in lines:
    total += int(deploy) + int(claim)
    body.append(f"{w:<6} {contract:<24} {name:<24} {expected:<16} {actual:<16} {int(deploy):>10} {int(claim):>10}")
wei = total * 1_125_000_000
qie = wei / 1e18
body.append("")
body.append(f"entries {len(lines)}")
body.append(f"totalGas {total}")
body.append(f"gasPriceGwei 1.125")
body.append(f"estimatedQie {qie:.12f}")
body.append(f"estimatedWei {wei}")
text = "\n".join(body) + "\n"
open(log_file, "w").write(text)
print(text)
PY
fi

rm -f "$ROOT/packages/contracts/script/demo/.forge-last.log" "$rows"
echo "rehearsal finished" >&2
