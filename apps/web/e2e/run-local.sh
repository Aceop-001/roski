#!/usr/bin/env bash
# Local E2E runner (§15). Prerequisites already running: @roski/core API on :4000 and @roski/web on :3000 (mainnet).
# This script adds a throwaway LOCAL claim chain (anvil, public dev keys) + a web instance on :3002 pointed at it,
# runs Playwright at 390 px and 1440 px, and tears the local chain + :3002 down. No real network funds are used.
set -euo pipefail
cd "$(dirname "$0")/.."
WEB_DIR=$PWD; CONTRACTS=../../packages/contracts
RPC=http://127.0.0.1:8545; CHAIN=31337
KEY0=$(cast wallet private-key --mnemonic "test test test test test test test test test test test junk" --mnemonic-index 0)
curl -sf -o /dev/null http://127.0.0.1:3000/ || { echo "start @roski/web on :3000 (and core on :4000) first"; exit 2; }

anvil --port 8545 --chain-id $CHAIN --hardfork shanghai --silent & ANVIL=$!
trap 'kill $ANVIL ${WEB:-} 2>/dev/null || true' EXIT
for _ in $(seq 1 50); do cast chain-id --rpc-url $RPC >/dev/null 2>&1 && break; sleep 0.2; done

(cd $CONTRACTS && forge build >/dev/null 2>&1)
PASSPORT=$(cd $CONTRACTS && forge create src/BuildPassport.sol:BuildPassport --rpc-url $RPC --private-key $KEY0 --broadcast --json | python3 -c 'import json,sys;print(json.load(sys.stdin)["deployedTo"])')
ENDORSE=$(cd $CONTRACTS && forge create src/RoskiEndorse.sol:RoskiEndorse --rpc-url $RPC --private-key $KEY0 --broadcast --json | python3 -c 'import json,sys;print(json.load(sys.stdin)["deployedTo"])')
echo "local passport: $PASSPORT · local endorse: $ENDORSE (chain $CHAIN)"

NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL:-http://127.0.0.1:4000/api/v1} \
  NEXT_PUBLIC_PASSPORT_ADDRESS=$PASSPORT NEXT_PUBLIC_ENDORSE_ADDRESS=$ENDORSE NEXT_PUBLIC_CHAIN_ID=$CHAIN NEXT_PUBLIC_RPC_URL=$RPC \
  ROSKI_INTERNAL_TOKEN=${ROSKI_INTERNAL_TOKEN:-} npx next start -p 3002 >/dev/null 2>&1 & WEB=$!
for _ in $(seq 1 100); do curl -sf -o /dev/null http://127.0.0.1:3002/ && break; sleep 0.3; done

E2E_PASSPORT=$PASSPORT E2E_ENDORSE=$ENDORSE E2E_ANVIL_RPC=$RPC E2E_ANVIL_CHAIN_ID=$CHAIN E2E_CLAIM_URL=http://127.0.0.1:3002 \
  npx playwright test --trace off "$@"
