// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {ValidatorNames} from "../src/ValidatorNames.sol";

/// Names ATTEST_KEY's own address on ValidatorNames (EIP-712 signed and sent by the same key; no relayer).
/// VALIDATORS_ADDRESS=0x... ATTEST_KEY=0x... ATTEST_NAME=... forge script script/AttestDemo.s.sol --rpc-url ... --broadcast
/// The contract does not check validator-set membership; on testnet this only exercises the mechanics.
contract AttestDemo is Script {
    uint256 internal constant QIE_MAINNET = 1990;

    function run() external {
        if (block.chainid == QIE_MAINNET) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet attest needs explicit owner approval");
        }
        ValidatorNames vn = ValidatorNames(vm.envAddress("VALIDATORS_ADDRESS"));
        uint256 pk = vm.envUint("ATTEST_KEY");
        string memory name = vm.envString("ATTEST_NAME");
        address who = vm.addr(pk);
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("RoskiValidators"), keccak256("1"), block.chainid, address(vn)));
        bytes32 sh = vn.hashClaim(ValidatorNames.Claim(who, keccak256(bytes(name)), vn.nonces(who), deadline));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        vm.startBroadcast(pk);
        vn.attest(name, deadline, abi.encodePacked(r, s, v));
        vm.stopBroadcast();
        console2.log("validator", who);
        console2.log("name", vn.nameOfValidator(who));
    }
}
