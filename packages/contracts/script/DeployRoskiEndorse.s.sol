// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {RoskiEndorse} from "../src/RoskiEndorse.sol";

/// forge script script/DeployRoskiEndorse.s.sol --rpc-url … --private-key … --broadcast
/// RoskiEndorse has no constructor arguments and no roles. Same mainnet guard as Deploy.s.sol.
contract DeployRoskiEndorse is Script {
    function run() external returns (RoskiEndorse e) {
        if (block.chainid == 1990) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploy needs explicit owner approval");
        }
        vm.startBroadcast();
        e = new RoskiEndorse();
        vm.stopBroadcast();
        console2.log("chainId", block.chainid);
        console2.log("RoskiEndorse", address(e));
    }
}
