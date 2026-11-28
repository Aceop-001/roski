// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {RoskiGate} from "../src/RoskiGate.sol";

/// PASSPORT_ADDRESS=0x… VALIDATORS_ADDRESS=0x… [QUSDC_ADDRESS=0x…] [QIE_ID_RESOLVER=0x…] [PRO_THRESHOLD=25000000] \
///   forge script script/DeployRoskiGate.s.sol --rpc-url "$QIE_RPC_URL" --private-key "$DEPLOYER_KEY" --broadcast
/// Unset QUSDC_ADDRESS / QIE_ID_RESOLVER deploy address(0): that criterion is skipped (treated as satisfied).
/// Same mainnet guard as Deploy.s.sol (D-006). No roles: the deployer keeps no authority.
contract DeployRoskiGate is Script {
    uint256 internal constant QIE_MAINNET = 1990;

    function run() external returns (RoskiGate gate) {
        if (block.chainid == QIE_MAINNET) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploy needs explicit owner approval");
        }
        address passport = vm.envAddress("PASSPORT_ADDRESS");
        address validators = vm.envAddress("VALIDATORS_ADDRESS");
        address qusdc = vm.envOr("QUSDC_ADDRESS", address(0));
        address resolver = vm.envOr("QIE_ID_RESOLVER", address(0));
        uint256 threshold = vm.envOr("PRO_THRESHOLD", uint256(25_000_000)); // 25 QUSDC, 6 decimals (D-022)
        require(passport.code.length > 0 && validators.code.length > 0, "passport/validators not deployed here");
        vm.startBroadcast();
        gate = new RoskiGate(passport, validators, resolver, qusdc, threshold);
        vm.stopBroadcast();
        console2.log("chainId", block.chainid);
        console2.log("RoskiGate", address(gate));
        console2.log("qusdc", qusdc);
        console2.log("qieIdResolver", resolver);
        console2.log("proThreshold", threshold);
    }
}
