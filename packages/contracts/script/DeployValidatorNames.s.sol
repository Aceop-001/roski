// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {ValidatorNames} from "../src/ValidatorNames.sol";

/// forge script script/DeployValidatorNames.s.sol --rpc-url "$QIE_RPC_URL" --private-key "$DEPLOYER_KEY" --broadcast
/// Same mainnet guard as Deploy.s.sol (D-006): refuses chain 1990 unless ROSKI_MAINNET_APPROVED=true.
/// No constructor arguments and no roles: the deployer holds no authority over the deployed contract.
contract DeployValidatorNames is Script {
    uint256 internal constant QIE_MAINNET = 1990;

    function run() external returns (ValidatorNames vn) {
        if (block.chainid == QIE_MAINNET) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploy needs explicit owner approval");
        }
        vm.startBroadcast();
        vn = new ValidatorNames();
        vm.stopBroadcast();
        console2.log("chainId", block.chainid);
        console2.log("ValidatorNames", address(vn));
    }
}
