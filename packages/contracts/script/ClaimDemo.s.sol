// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {BuildPassport} from "../src/BuildPassport.sol";

/// A claim target we deploy ourselves; owner() is the deployer, so claims are owner-verified.
contract DemoTarget {
    address public owner;
    constructor(address o) { owner = o; }
}

/// Deploys 5 DemoTargets, claims each (EIP-712 signed by CLAIMANT_KEY), then revokes and re-claims the first.
/// PASSPORT_ADDRESS=0x... CLAIMANT_KEY=0x... forge script script/ClaimDemo.s.sol --rpc-url ... --broadcast
/// Same mainnet guard as Deploy.s.sol (D-006).
contract ClaimDemo is Script {
    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );

    function run() external {
        if (block.chainid == 1990) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet claims need explicit owner approval");
        }
        BuildPassport p = BuildPassport(vm.envAddress("PASSPORT_ADDRESS"));
        uint256 pk = vm.envUint("CLAIMANT_KEY");
        address me = vm.addr(pk);
        string[5] memory names = ["roski-demo-1", "roski-demo-2", "roski-demo-3", "roski-demo-4", "roski-demo-5"];
        uint256 deadline = block.timestamp + 1 hours;

        vm.startBroadcast(pk);
        address first;
        for (uint256 i; i < 5; i++) {
            address t = address(new DemoTarget(me));
            if (i == 0) first = t;
            _claim(p, pk, t, names[i], deadline);
            console2.log(names[i], t);
        }
        p.revoke(first);
        _claim(p, pk, first, "roski-demo-1b", deadline);
        vm.stopBroadcast();
        console2.log("re-claimed", first);
    }

    function _claim(BuildPassport p, uint256 pk, address t, string memory name, uint256 deadline) internal {
        address me = vm.addr(pk);
        bytes32 commit = keccak256(abi.encodePacked("roski-demo:", name));
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)));
        bytes32 sh = keccak256(abi.encode(CLAIM_TYPEHASH, t, me, keccak256(bytes(name)), commit, p.nonces(me), deadline));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        p.claim(t, name, commit, deadline, abi.encodePacked(r, s, v));
    }
}
