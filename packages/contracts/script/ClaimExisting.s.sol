// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {BuildPassport} from "../src/BuildPassport.sol";

/// Claims an EXISTING contract under CLAIM_NAME, signed and sent by CLAIMANT_KEY (EIP-712, no relayer).
/// owner-verified iff TARGET.owner() == claimant; otherwise the passport is recorded as self-declared.
/// Only claim contracts the claimant controls (mainnet push R6).
/// PASSPORT_ADDRESS=0x… TARGET=0x… CLAIM_NAME=… CLAIMANT_KEY=0x… forge script script/ClaimExisting.s.sol --rpc-url … --broadcast
/// Same mainnet guard as Deploy.s.sol (D-006).
contract ClaimExisting is Script {
    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );

    function run() external {
        if (block.chainid == 1990) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet claims need explicit owner approval");
        }
        BuildPassport p = BuildPassport(vm.envAddress("PASSPORT_ADDRESS"));
        address target = vm.envAddress("TARGET");
        string memory name = vm.envString("CLAIM_NAME");
        uint256 pk = vm.envUint("CLAIMANT_KEY");
        address me = vm.addr(pk);
        require(target.code.length > 0, "TARGET has no code on this chain");
        uint256 deadline = block.timestamp + 1 hours;
        bytes32 commit = keccak256(abi.encodePacked("roski:", name));
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)));
        bytes32 sh = keccak256(abi.encode(CLAIM_TYPEHASH, target, me, keccak256(bytes(name)), commit, p.nonces(me), deadline));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        vm.startBroadcast(pk);
        p.claim(target, name, commit, deadline, abi.encodePacked(r, s, v));
        vm.stopBroadcast();
        console2.log("claimed", target);
        console2.log("name", p.nameOf(target));
    }
}
