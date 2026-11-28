// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Vm} from "forge-std/Vm.sol";
import {IERC721Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {BuildPassport} from "../src/BuildPassport.sol";

/// owner() returns a fixed address.
contract OwnedTarget {
    address public owner;
    constructor(address o) { owner = o; }
}

/// No owner() at all.
contract NoOwnerTarget {}

contract BuildPassportTest is Test {
    BuildPassport internal p;

    uint256 internal constant HOLDER_PK = 0xA11CE;
    uint256 internal constant OTHER_PK = 0xB0B;
    address internal holder;
    address internal other;
    address internal admin = address(this);

    address internal target;   // contract being claimed
    address internal target2;

    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );
    bytes32 internal constant COMMIT = keccak256("commit-v1");

    function setUp() public {
        vm.chainId(1990);
        holder = vm.addr(HOLDER_PK);
        other = vm.addr(OTHER_PK);
        p = new BuildPassport();
        target = address(new OwnedTarget(holder));
        target2 = address(new NoOwnerTarget());
    }

    // ---------------------------------------------------------------- helpers

    function _domainSeparator() internal view returns (bytes32) {
        return keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)
        ));
    }

    function _sign(uint256 pk, address contractAddr, string memory name, uint256 nonce, uint256 deadline)
        internal view returns (bytes memory)
    {
        bytes32 structHash = keccak256(abi.encode(
            CLAIM_TYPEHASH, contractAddr, vm.addr(pk), keccak256(bytes(name)), COMMIT, nonce, deadline
        ));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", _domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _claimAs(uint256 pk, address contractAddr, string memory name) internal returns (uint256) {
        address who = vm.addr(pk);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(pk, contractAddr, name, p.nonces(who), deadline);
        vm.prank(who);
        return p.claim(contractAddr, name, COMMIT, deadline, sig);
    }

    function _id(address a) internal pure returns (uint256) { return uint256(uint160(a)); }

    function _expectNonexistent(uint256 id) internal {
        vm.expectRevert(abi.encodeWithSelector(IERC721Errors.ERC721NonexistentToken.selector, id));
    }

    // ------------------------------------------------- D-001: claim() check order

    function test_order_zeroAddressCheckedBeforePause() public {
        p.pause();
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(HOLDER_PK, address(0), "zero", 0, deadline);
        vm.prank(holder);
        vm.expectRevert(BuildPassport.ZeroAddress.selector);
        p.claim(address(0), "zero", COMMIT, deadline, sig);
    }

    function test_order_pauseCheckedForValidAddress() public {
        p.pause();
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(HOLDER_PK, target, "ok", 0, deadline);
        vm.prank(holder);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        p.claim(target, "ok", COMMIT, deadline, sig);

        // step 1 precedes step 2+: paused AND expired must report the pause, not Expired()
        uint256 past = block.timestamp - 1;
        bytes memory expiredSig = _sign(HOLDER_PK, target, "ok", 0, past);
        vm.prank(holder);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        p.claim(target, "ok", COMMIT, past, expiredSig);

        assertEq(p.totalClaims(), 0);
        assertEq(p.nonces(holder), 0);
        assertEq(p.nameOwner(keccak256("ok")), 0);
        _expectNonexistent(_id(target));
        p.ownerOf(_id(target));

        // nonce was not consumed: the same signature succeeds once unpaused
        p.unpause();
        vm.prank(holder);
        assertEq(p.claim(target, "ok", COMMIT, deadline, sig), _id(target));
    }

    // ------------------------------------------------------------ spec §6.9 tests

    // 1 claim happy
    function test_01_claimHappy() public {
        uint256 id = _claimAs(HOLDER_PK, target, "roski-app");
        assertEq(p.ownerOf(id), holder);
        (bool claimed, address owner, bytes32 nameHash, bool attested, bool verified, uint64 at, bool revoked)
            = p.resolve(target);
        assertTrue(claimed);
        assertEq(owner, holder);
        assertEq(nameHash, keccak256("roski-app"));
        assertFalse(attested);
        assertTrue(verified);
        assertEq(at, uint64(block.timestamp));
        assertFalse(revoked);
        assertEq(p.totalClaims(), 1);
        assertEq(p.nonces(holder), 1);
    }

    // 7 claim twice on a live passport -> AlreadyClaimed
    function test_07_claimTwiceLive() public {
        _claimAs(HOLDER_PK, target, "first");
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(OTHER_PK, target, "second", 0, deadline);
        vm.prank(other);
        vm.expectRevert(BuildPassport.AlreadyClaimed.selector);
        p.claim(target, "second", COMMIT, deadline, sig);
    }

    // 13-20 lifecycle: claim -> revoke -> third-party claim -> re-claim, full state vector each step
    function test_lifecycle_claim_revoke_reclaim() public {
        uint256 id = _id(target);

        // --- claim
        vm.recordLogs();
        assertEq(_claimAs(HOLDER_PK, target, "alpha"), id);
        uint256 lockedEvents = _countLocked(vm.getRecordedLogs(), id);
        assertEq(p.ownerOf(id), holder);
        assertTrue(p.locked(id));
        _assertVector(true, false, false, 0, 1, holder);
        assertEq(p.nameOwner(keccak256("alpha")), id);
        // pre-revoke signature for the later re-claim (nonce 1); replayed afterwards to prove it is single-use (19)
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory reclaimSig = _sign(HOLDER_PK, target, "beta", 1, deadline);

        // --- attest before revoke (22)
        p.attest(target, true);

        // --- revoke (13): burns, retains owner
        vm.prank(holder);
        p.revoke(target);
        _expectNonexistent(id);
        p.ownerOf(id);
        _expectNonexistent(id);
        p.locked(id);
        _assertVector(false, true, true, 0, 1, holder);
        assertEq(p.nameOwner(keccak256("alpha")), 0);
        assertEq(p.nameOf(target), "");          // 34

        // --- 15: name freed for a different contract
        _claimAs(OTHER_PK, target2, "alpha");
        assertEq(p.nameOwner(keccak256("alpha")), _id(target2));

        // --- 16: third-party claim of the revoked passport
        bytes memory otherSig = _sign(OTHER_PK, target, "gamma", p.nonces(other), deadline);
        vm.prank(other);
        vm.expectRevert(abi.encodeWithSelector(BuildPassport.AlreadyRevoked.selector, target));
        p.claim(target, "gamma", COMMIT, deadline, otherSig);

        // --- 17/18/29: last holder re-claims, same id re-minted
        vm.recordLogs();
        vm.prank(holder);
        assertEq(p.claim(target, "beta", COMMIT, deadline, reclaimSig), id);
        lockedEvents += _countLocked(vm.getRecordedLogs(), id);
        assertEq(p.ownerOf(id), holder);
        assertTrue(p.locked(id));
        _assertVector(true, false, true, 1, 2, holder); // totalClaims: target + target2, unchanged by re-claim
        assertEq(p.nameOwner(keccak256("beta")), id);
        assertEq(p.nameOf(target), "beta");      // 33

        // --- 19: replaying the consumed signature fails
        vm.prank(holder);
        p.revoke(target);
        vm.prank(holder);
        vm.expectRevert(BuildPassport.BadSignature.selector);
        p.claim(target, "beta", COMMIT, deadline, reclaimSig);

        // --- 20: Locked exactly once per mint
        assertEq(lockedEvents, 2);
    }

    function _assertVector(bool claimed_, bool revoked_, bool attested_, uint16 revs, uint256 total, address owner_)
        internal view
    {
        (bool claimed, address owner, , bool attested, , , bool revoked) = p.resolve(target);
        assertEq(claimed, claimed_, "claimed");
        assertEq(revoked, revoked_, "revoked");
        assertEq(attested, attested_, "attested");
        assertEq(owner, owner_, "owner");
        assertEq(p.revocations(target), revs, "revocationCount");
        assertEq(p.totalClaims(), total, "totalClaims");
    }

    function _countLocked(Vm.Log[] memory logs, uint256 id) internal view returns (uint256 n) {
        bytes32 sig = keccak256("Locked(uint256)");
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].emitter == address(p) && logs[i].topics[0] == sig && abi.decode(logs[i].data, (uint256)) == id) n++;
        }
    }

    // 14 revoke gated to owner/admin
    function test_14_revokeGate() public {
        _claimAs(HOLDER_PK, target, "alpha");
        vm.prank(other);
        vm.expectRevert(BuildPassport.NotOwner.selector);
        p.revoke(target);
        p.revoke(target); // admin
        (, , , , , , bool revoked) = p.resolve(target);
        assertTrue(revoked);
    }

    // 21 attest role gate
    function test_21_attestRoleGate() public {
        _claimAs(HOLDER_PK, target, "alpha");
        vm.prank(other);
        vm.expectRevert();
        p.attest(target, true);
        p.attest(target, true);
        (, , , bool attested, , , ) = p.resolve(target);
        assertTrue(attested);
        vm.expectRevert(BuildPassport.NotClaimed.selector);
        p.attest(target2, true);
    }

    // 23 pause blocks claim but not resolve
    function test_23_pauseBlocksClaimNotResolve() public {
        _claimAs(HOLDER_PK, target, "alpha");
        p.pause();
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(OTHER_PK, target2, "beta", 0, deadline);
        vm.prank(other);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        p.claim(target2, "beta", COMMIT, deadline, sig);
        (bool claimed, , , , , , ) = p.resolve(target);
        assertTrue(claimed);
    }

    // 12 transfer reverts Soulbound
    function test_12_transferSoulbound() public {
        uint256 id = _claimAs(HOLDER_PK, target, "alpha");
        vm.prank(holder);
        vm.expectRevert(BuildPassport.Soulbound.selector);
        p.transferFrom(holder, other, id);
    }

    // 24 supportsInterface
    function test_24_supportsInterface() public view {
        assertTrue(p.supportsInterface(0x01ffc9a7));
        assertTrue(p.supportsInterface(0x80ac58cd));
        assertTrue(p.supportsInterface(0xb45a3c0e));
    }

    // 25 locked() true for live token
    function test_25_lockedTrue() public {
        uint256 id = _claimAs(HOLDER_PK, target, "alpha");
        assertTrue(p.locked(id));
    }

    // 26 locked() reverts for nonexistent token
    function test_26_lockedRevertsNonexistent() public {
        _expectNonexistent(_id(target));
        p.locked(_id(target));
    }

    // 28 exact token id
    function test_28_exactTokenId() public {
        uint256 id = _claimAs(HOLDER_PK, target, "alpha");
        assertEq(id, _id(target));
        assertEq(p.ownerOf(_id(target)), holder);
        _expectNonexistent(0);
        p.ownerOf(0);
        // second passport for another contract must not collide with slot 0
        assertEq(_claimAs(OTHER_PK, target2, "beta"), _id(target2));
    }

    // 31 claim(address(0)) reverts ZeroAddress and leaves no trace
    function test_31_zeroAddressNoTrace() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(HOLDER_PK, address(0), "zero", 0, deadline);
        vm.prank(holder);
        vm.expectRevert(BuildPassport.ZeroAddress.selector);
        p.claim(address(0), "zero", COMMIT, deadline, sig);
        assertEq(p.totalClaims(), 0);
        assertEq(p.nameOwner(keccak256("zero")), 0);
        assertEq(p.nonces(holder), 0);
        _expectNonexistent(0);
        p.ownerOf(0);
    }

    // 32 nameOf returns the claimed name
    function test_32_nameOf() public {
        _claimAs(HOLDER_PK, target, "roski-app");
        assertEq(p.nameOf(target), "roski-app");
    }
}
