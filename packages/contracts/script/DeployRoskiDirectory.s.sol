// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {RoskiDirectory} from "../src/RoskiDirectory.sol";

/// PASSPORT_ADDRESS=0x… DIRECTORY_ADMIN=0x… forge script script/DeployRoskiDirectory.s.sol --rpc-url … --private-key … --broadcast
/// The admin goes straight to DIRECTORY_ADMIN, so the deploying key never holds it. Same mainnet guard as Deploy.s.sol.
contract DeployRoskiDirectory is Script {
    uint256 internal constant QIE_MAINNET = 1990;

    function run() external returns (RoskiDirectory dir) {
        if (block.chainid == QIE_MAINNET) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploy needs explicit owner approval");
        }
        address passport = vm.envAddress("PASSPORT_ADDRESS");
        address admin = vm.envAddress("DIRECTORY_ADMIN");
        require(passport.code.length > 0, "passport not deployed here");
        vm.startBroadcast();
        dir = new RoskiDirectory(passport, admin);
        vm.stopBroadcast();
        console2.log("chainId", block.chainid);
        console2.log("RoskiDirectory", address(dir));
        console2.log("admin", dir.admin());
        console2.log("tierOf(passport)", dir.tierOf(passport));
    }
}
