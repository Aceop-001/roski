// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {BuildPassport} from "../src/BuildPassport.sol";
import {DemoTarget} from "./ClaimDemo.s.sol";

/// Deploys ONE DemoTarget whose owner() is the claimant and claims it under CLAIM_NAME, so the passport is
/// owner-verified. It is a Roski demo contract, not a third-party project, and is labelled as such everywhere.
/// PASSPORT_ADDRESS=0x… CLAIMANT_KEY=0x… CLAIM_NAME=… forge script script/ClaimOwnedDemo.s.sol --rpc-url … --broadcast
/// Same mainnet guard as Deploy.s.sol (D-006).
contract ClaimOwnedDemo is Script {
    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );

    function run() external {
        if (block.chainid == 1990) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet claims need explicit owner approval");
        }
        BuildPassport p = BuildPassport(vm.envAddress("PASSPORT_ADDRESS"));
        uint256 pk = vm.envUint("CLAIMANT_KEY");
        string memory name = vm.envString("CLAIM_NAME");
        address me = vm.addr(pk);
        uint256 deadline = block.timestamp + 1 hours;
        bytes32 commit = keccak256(abi.encodePacked("roski-demo:", name));

        vm.startBroadcast(pk);
        address t = address(new DemoTarget(me));
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)));
        bytes32 sh = keccak256(abi.encode(CLAIM_TYPEHASH, t, me, keccak256(bytes(name)), commit, p.nonces(me), deadline));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        p.claim(t, name, commit, deadline, abi.encodePacked(r, s, v));
        vm.stopBroadcast();

        console2.log("target", t);
        console2.log("name", p.nameOf(t));
    }
}
