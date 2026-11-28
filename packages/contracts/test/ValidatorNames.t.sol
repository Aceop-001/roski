// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {ValidatorNames} from "../src/ValidatorNames.sol";
import {BuildPassport} from "../src/BuildPassport.sol";
import {NameRules} from "../src/NameRules.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// Exposes BuildPassport's internal name check unchanged (BuildPassport itself is frozen, v3 rule 1).
contract PassportNameHarness is BuildPassport {
    function check(string calldata name) external pure {
        _validateName(name);
    }
}

contract NameRulesHarness {
    function check(string calldata name) external pure {
        NameRules.validate(name);
    }
}

abstract contract VNBase is Test {
    ValidatorNames internal vn;
    uint256 internal constant PK = 0xB0B;
    uint256 internal constant PK2 = 0xCA7;
    address internal val;
    address internal val2;
    uint64 internal deadline;

    bytes32 internal constant CLAIM_TYPEHASH =
        keccak256("Claim(address validator,bytes32 nameHash,uint256 nonce,uint64 deadline)");

    event ValidatorNamed(address indexed validator, string name);
    event ValidatorReleased(address indexed validator, string name);

    function setUp() public virtual {
        vm.chainId(1990);
        vn = new ValidatorNames();
        val = vm.addr(PK);
        val2 = vm.addr(PK2);
        vm.warp(1_800_000_000);
        deadline = uint64(block.timestamp + 1 hours);
    }

    function _digest(address v, string memory name, uint256 nonce, uint64 dl) internal view returns (bytes32) {
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("RoskiValidators"), keccak256("1"), block.chainid, address(vn)));
        bytes32 sh = keccak256(abi.encode(CLAIM_TYPEHASH, v, keccak256(bytes(name)), nonce, dl));
        return keccak256(abi.encodePacked("\x19\x01", ds, sh));
    }

    function _sig(uint256 pk, address v, string memory name, uint64 dl) internal view returns (bytes memory) {
        (uint8 vv, bytes32 r, bytes32 s) = vm.sign(pk, _digest(v, name, vn.nonces(v), dl));
        return abi.encodePacked(r, s, vv);
    }

    function _attest(uint256 pk, string memory name) internal {
        address v = vm.addr(pk);
        bytes memory s = _sig(pk, v, name, deadline);
        vm.prank(v);
        vn.attest(name, deadline, s);
    }
}

contract ValidatorNamesTest is VNBase {
    function test_attest_happy_path() public {
        _attest(PK, "qie-node-1");
        assertEq(vn.nameOfValidator(val), "qie-node-1");
        assertEq(vn.nameOwner(keccak256("qie-node-1")), val);
        assertEq(vn.namedAt(val), uint64(block.timestamp));
        assertEq(vn.count(), 1);
    }

    function test_attest_emits_event() public {
        bytes memory s = _sig(PK, val, "qie-node-1", deadline);
        vm.expectEmit(true, false, false, true, address(vn));
        emit ValidatorNamed(val, "qie-node-1");
        vm.prank(val);
        vn.attest("qie-node-1", deadline, s);
    }

    function test_attest_reverts_expired() public {
        bytes memory s = _sig(PK, val, "qie-node-1", deadline);
        vm.warp(uint256(deadline) + 1);
        vm.prank(val);
        vm.expectRevert(ValidatorNames.Expired.selector);
        vn.attest("qie-node-1", deadline, s);
    }

    function test_attest_at_deadline_succeeds() public {
        bytes memory s = _sig(PK, val, "qie-node-1", deadline);
        vm.warp(deadline);                                       // block.timestamp == deadline is allowed
        vm.prank(val);
        vn.attest("qie-node-1", deadline, s);
        assertEq(vn.count(), 1);
    }

    function test_attest_reverts_bad_signature() public {
        bytes memory s = _sig(PK, val, "qie-node-1", deadline);
        vm.prank(val);
        vm.expectRevert(ValidatorNames.BadSignature.selector);
        vn.attest("qie-node-2", deadline, s);                    // signed a different name
        vm.prank(val);
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureLength.selector, uint256(1)));
        vn.attest("qie-node-1", deadline, hex"00");              // malformed bytes: OZ error, as in BuildPassport
    }

    function test_attest_reverts_wrong_signer() public {
        bytes memory s = _sig(PK2, val, "qie-node-1", deadline); // val2's key signs val's claim
        vm.prank(val);
        vm.expectRevert(ValidatorNames.BadSignature.selector);
        vn.attest("qie-node-1", deadline, s);
        bytes memory own = _sig(PK, val, "qie-node-1", deadline); // val's own signature, relayed by val2
        vm.prank(val2);
        vm.expectRevert(ValidatorNames.BadSignature.selector);
        vn.attest("qie-node-1", deadline, own);
    }

    function test_attest_reverts_name_taken() public {
        _attest(PK, "qie-node-1");
        bytes memory s = _sig(PK2, val2, "qie-node-1", deadline);
        vm.prank(val2);
        vm.expectRevert(ValidatorNames.NameTaken.selector);
        vn.attest("qie-node-1", deadline, s);
    }

    function test_attest_reverts_already_named() public {
        _attest(PK, "qie-node-1");
        bytes memory s = _sig(PK, val, "qie-node-1", deadline);
        vm.prank(val);
        vm.expectRevert(ValidatorNames.AlreadyNamed.selector);   // same name again
        vn.attest("qie-node-1", deadline, s);
    }

    /// D-023: a named validator cannot take a second, free name (it would orphan the first nameOwner entry).
    function test_attest_reverts_second_name_without_release() public {
        _attest(PK, "qie-node-1");
        bytes memory s = _sig(PK, val, "qie-node-9", deadline);
        vm.prank(val);
        vm.expectRevert(ValidatorNames.AlreadyNamed.selector);
        vn.attest("qie-node-9", deadline, s);
        assertEq(vn.nameOwner(keccak256("qie-node-9")), address(0));
    }

    function test_attest_reverts_invalid_name() public {
        string[9] memory bad = [
            "",                                                                   // empty
            "a1234567890123456789012345678901234567890123456789012345678901234", // 65 bytes
            "-node", "node-",                                                     // edge hyphens
            "Node", "qie node", "qie_node", "qie.node",                           // outside [a-z0-9-]
            unicode"nödé"                                                         // non-ASCII
        ];
        assertEq(bytes(bad[1]).length, 65);
        for (uint256 i; i < bad.length; ++i) {
            bytes memory s = _sig(PK, val, bad[i], deadline);
            vm.prank(val);
            vm.expectRevert(ValidatorNames.InvalidName.selector);
            vn.attest(bad[i], deadline, s);
        }
    }

    /// D-022: name rules are BuildPassport's; it allows "--", so this contract does too.
    function test_attest_accepts_double_hyphen_and_64_bytes() public {
        _attest(PK, "qie--node");
        string memory n64 = "a123456789012345678901234567890123456789012345678901234567890123";
        assertEq(bytes(n64).length, 64);
        _attest(PK2, n64);
        assertEq(vn.nameOfValidator(val2), n64);
    }

    function test_attest_increments_nonce() public {
        assertEq(vn.nonces(val), 0);
        _attest(PK, "qie-node-1");
        assertEq(vn.nonces(val), 1);
        bytes memory replay = _sig(PK, val, "qie-node-1", deadline); // built with nonce 1 now
        vm.prank(val);
        vn.release();
        bytes memory old = abi.encodePacked(_staleSig());
        vm.prank(val);
        vm.expectRevert(ValidatorNames.BadSignature.selector);     // nonce-0 signature cannot be replayed
        vn.attest("qie-node-1", deadline, old);
        vm.prank(val);
        vn.attest("qie-node-1", deadline, replay);
        assertEq(vn.nonces(val), 2);
    }

    function _staleSig() internal view returns (bytes memory) {
        (uint8 vv, bytes32 r, bytes32 s) = vm.sign(PK, _digest(val, "qie-node-1", 0, deadline));
        return abi.encodePacked(r, s, vv);
    }

    function test_release_clears_state() public {
        _attest(PK, "qie-node-1");
        vm.expectEmit(true, false, false, true, address(vn));
        emit ValidatorReleased(val, "qie-node-1");
        vm.prank(val);
        vn.release();
        assertEq(vn.nameOfValidator(val), "");
        assertEq(vn.nameOwner(keccak256("qie-node-1")), address(0));
        assertEq(vn.namedAt(val), 0);
        assertEq(vn.count(), 0);
        assertEq(vn.nonces(val), 1);                               // nonce is never reset
    }

    function test_release_reverts_not_named() public {
        vm.prank(val);
        vm.expectRevert(ValidatorNames.NotNamed.selector);
        vn.release();
        _attest(PK, "qie-node-1");
        vm.prank(val2);                                            // someone else cannot release val's name
        vm.expectRevert(ValidatorNames.NotNamed.selector);
        vn.release();
        assertEq(vn.nameOfValidator(val), "qie-node-1");
    }

    function test_reclaim_after_release_succeeds() public {
        _attest(PK, "qie-node-1");
        vm.prank(val);
        vn.release();
        _attest(PK2, "qie-node-1");                                // freed name is takeable by another
        assertEq(vn.nameOwner(keccak256("qie-node-1")), val2);
        _attest(PK, "qie-node-2");                                 // and the releaser can name again
        assertEq(vn.nameOfValidator(val), "qie-node-2");
    }

    function test_count_tracks_lifecycle() public {
        assertEq(vn.count(), 0);
        _attest(PK, "a");
        _attest(PK2, "b");
        assertEq(vn.count(), 2);
        vm.prank(val);
        vn.release();
        assertEq(vn.count(), 1);
        _attest(PK, "c");
        assertEq(vn.count(), 2);
        vm.prank(val2);
        vn.release();
        vm.prank(val);
        vn.release();
        assertEq(vn.count(), 0);
    }

    function test_hashClaim_matches_typehash_and_rejects_zero_validator() public {
        ValidatorNames.Claim memory c = ValidatorNames.Claim(val, keccak256("x"), 7, deadline);
        assertEq(vn.hashClaim(c), keccak256(abi.encode(CLAIM_TYPEHASH, val, keccak256("x"), uint256(7), deadline)));
        c.validator = address(0);
        vm.expectRevert(ValidatorNames.ZeroAddress.selector);
        vn.hashClaim(c);
    }

    /// Maps a seed to a valid name of 1-32 chars over [a-z0-9], attests, reads back, releases.
    function testFuzz_name_roundtrip(bytes32 seed) public {
        uint256 len = (uint8(seed[0]) % 32) + 1;
        bytes memory alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
        bytes memory b = new bytes(len);
        for (uint256 i; i < len; ++i) b[i] = alphabet[uint8(seed[i]) % 36];
        string memory name = string(b);
        _attest(PK, name);
        assertEq(vn.nameOfValidator(val), name);
        assertEq(vn.nameOwner(keccak256(b)), val);
        vm.prank(val);
        vn.release();
        assertEq(vn.nameOfValidator(val), "");
        assertEq(vn.nameOwner(keccak256(b)), address(0));
    }

    /// D-022 parity: NameRules accepts exactly what BuildPassport accepts, for arbitrary bytes.
    function testFuzz_name_rules_parity_with_buildpassport(bytes memory raw) public {
        PassportNameHarness bp = new PassportNameHarness();
        NameRulesHarness nr = new NameRulesHarness();
        (bool okBp,) = address(bp).call(abi.encodeCall(PassportNameHarness.check, (string(raw))));
        (bool okNr,) = address(nr).call(abi.encodeCall(NameRulesHarness.check, (string(raw))));
        assertEq(okNr, okBp);
    }

    /// Same, biased toward the interesting alphabet ([a-z0-9-] plus neighbours) so valid names actually occur.
    function testFuzz_name_rules_parity_near_alphabet(bytes32 seed, uint8 lenSeed) public {
        bytes memory alphabet = "-az09`{/:A_";
        uint256 len = lenSeed % 70;                                // covers 0 and > 64
        bytes memory b = new bytes(len);
        for (uint256 i; i < len; ++i) b[i] = alphabet[uint8(seed[i % 32] ^ bytes1(uint8(i))) % 11];
        PassportNameHarness bp = new PassportNameHarness();
        NameRulesHarness nr = new NameRulesHarness();
        (bool okBp,) = address(bp).call(abi.encodeCall(PassportNameHarness.check, (string(b))));
        (bool okNr,) = address(nr).call(abi.encodeCall(NameRulesHarness.check, (string(b))));
        assertEq(okNr, okBp);
    }
}
