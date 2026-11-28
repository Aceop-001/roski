// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {BuildPassport} from "../src/BuildPassport.sol";

/// forge script script/Deploy.s.sol --rpc-url "$QIE_RPC_URL" --private-key "$DEPLOYER_KEY" --broadcast
/// Mainnet guard (D-006): refuses QIE mainnet (chain 1990) unless ROSKI_MAINNET_APPROVED=true is set by the owner.
contract Deploy is Script {
    uint256 internal constant QIE_MAINNET = 1990;

    function run() external returns (BuildPassport passport) {
        if (block.chainid == QIE_MAINNET) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploy needs explicit owner approval");
        }
        vm.startBroadcast();
        passport = new BuildPassport();
        vm.stopBroadcast();
        console2.log("chainId", block.chainid);
        console2.log("BuildPassport", address(passport));
        console2.log("admin", msg.sender);
    }
}
