// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Vm} from "forge-std/Vm.sol";
import {IERC721Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {BuildPassport} from "../src/BuildPassport.sol";

/// owner() returns a fixed address.
contract OwnedTarget {
    address public owner;
    constructor(address o) { owner = o; }
}

/// No owner() at all.
contract NoOwnerTarget {}

/// owner() reverts.
contract RevertingOwnerTarget {
    function owner() external pure returns (address) { revert("nope"); }
}

/// owner() returns 64 bytes — not a single ABI word.
contract GarbageOwnerTarget {
    function owner() external pure returns (bytes32, bytes32) { return (bytes32(uint256(1)), bytes32(uint256(2))); }
}

/// owner() returns one 32-byte word whose upper 96 bits are set (bit 160 + the holder's address).
contract DirtyOwnerTarget {
    uint256 internal immutable word;
    constructor(address o) { word = (uint256(1) << 160) | uint256(uint160(o)); }
    fallback() external {
        uint256 w = word;
        assembly {
            mstore(0, w)
            return(0, 32)
        }
    }
}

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

    // ------------------------------------------------ M2: remaining §6.9 tests

    function _claimExpectRevert(uint256 pk, address contractAddr, string memory name, uint256 nonce,
                                uint256 deadline, bytes memory err) internal
    {
        bytes memory sig = _sign(pk, contractAddr, name, nonce, deadline);
        vm.prank(vm.addr(pk));
        vm.expectRevert(err);
        p.claim(contractAddr, name, COMMIT, deadline, sig);
    }

    function _verified(address a) internal view returns (bool v) {
        (, , , , v, , ) = p.resolve(a);
    }

    function _revokeAsHolder() internal {
        vm.prank(holder);
        p.revoke(target);
    }

    // 2 expired deadline
    function test_02_expiredDeadline() public {
        vm.warp(1_000_000);
        _claimExpectRevert(HOLDER_PK, target, "alpha", 0, block.timestamp - 1,
            abi.encodeWithSelector(BuildPassport.Expired.selector));
        // boundary: deadline == block.timestamp is still valid
        uint256 deadline = block.timestamp;
        bytes memory sig = _sign(HOLDER_PK, target, "alpha", 0, deadline);
        vm.prank(holder);
        p.claim(target, "alpha", COMMIT, deadline, sig);
    }

    // 3 bad signature: wrong signer, malformed bytes, and tampered field
    function test_03_badSignature() public {
        uint256 deadline = block.timestamp + 1 hours;
        // signed by OTHER, submitted by holder
        bytes memory sig = _sign(OTHER_PK, target, "alpha", 0, deadline);
        vm.prank(holder);
        vm.expectRevert(BuildPassport.BadSignature.selector);
        p.claim(target, "alpha", COMMIT, deadline, sig);
        // malformed length: OZ ECDSA rejects it before the signer comparison (§6.4 step 7 uses ECDSA.recover)
        vm.prank(holder);
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureLength.selector, 2));
        p.claim(target, "alpha", COMMIT, deadline, hex"1234");
        // valid holder signature but a different commitHash submitted
        bytes memory good = _sign(HOLDER_PK, target, "alpha", 0, deadline);
        vm.prank(holder);
        vm.expectRevert(BuildPassport.BadSignature.selector);
        p.claim(target, "alpha", keccak256("other-commit"), deadline, good);
        assertEq(p.nonces(holder), 0);
    }

    // 4 replay same nonce
    function test_04_replaySameNonce() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(HOLDER_PK, target, "alpha", 0, deadline);
        vm.prank(holder);
        p.claim(target, "alpha", COMMIT, deadline, sig);
        // same signature, fresh contract + name would need a new struct; replay the nonce-0 sig for target2
        bytes memory sig2 = _sign(HOLDER_PK, target2, "beta", 0, deadline);
        vm.prank(holder);
        vm.expectRevert(BuildPassport.BadSignature.selector);
        p.claim(target2, "beta", COMMIT, deadline, sig2);
        assertEq(p.nonces(holder), 1);
    }

    // 5 name taken
    function test_05_nameTaken() public {
        _claimAs(HOLDER_PK, target, "alpha");
        _claimExpectRevert(OTHER_PK, target2, "alpha", 0, block.timestamp + 1 hours,
            abi.encodeWithSelector(BuildPassport.NameTaken.selector));
    }

    // 6 invalid name
    function test_06_invalidName() public {
        string[8] memory bad = [
            "", "-lead", "trail-", "Upper", "under_score", "sp ace", "dot.name",
            "a123456789a123456789a123456789a123456789a123456789a123456789abcde" // 65 bytes
        ];
        for (uint256 i; i < bad.length; i++) {
            _claimExpectRevert(HOLDER_PK, target, bad[i], 0, block.timestamp + 1 hours,
                abi.encodeWithSelector(BuildPassport.InvalidName.selector));
        }
        // 64 bytes, single char, inner hyphen: valid
        _claimAs(HOLDER_PK, target, "a123456789a123456789a123456789a123456789a123456789a123456789abcd");
        _claimAs(HOLDER_PK, target2, "a-0");
    }

    // 8 owner() verified -> ownerVerified
    function test_08_ownerVerified() public {
        vm.expectEmit(true, true, false, true, address(p));
        emit BuildPassport.Claimed(target, holder, "alpha", COMMIT, true);
        _claimAs(HOLDER_PK, target, "alpha");
        assertTrue(_verified(target));
        // owner() pointing at someone else -> declared
        address foreign = address(new OwnedTarget(other));
        _claimAs(HOLDER_PK, foreign, "beta");
        assertFalse(_verified(foreign));
    }

    // 9 owner() absent -> declared
    function test_09_ownerAbsent() public {
        vm.expectEmit(true, true, false, true, address(p));
        emit BuildPassport.Claimed(target2, holder, "alpha", COMMIT, false);
        _claimAs(HOLDER_PK, target2, "alpha");
        assertFalse(_verified(target2));
        // an EOA "contract" address also degrades to declared
        address eoa = makeAddr("eoa");
        _claimAs(HOLDER_PK, eoa, "beta");
        assertFalse(_verified(eoa));
    }

    // 10 owner() reverts -> declared
    function test_10_ownerReverts() public {
        address t = address(new RevertingOwnerTarget());
        _claimAs(HOLDER_PK, t, "alpha");
        assertFalse(_verified(t));
        (bool claimed, , , , , , ) = p.resolve(t);
        assertTrue(claimed);
    }

    // 11 owner() returns garbage -> declared
    function test_11_ownerGarbage() public {
        address t = address(new GarbageOwnerTarget());
        _claimAs(HOLDER_PK, t, "alpha");
        assertFalse(_verified(t));
    }

    // 13 revoke burns: ownerOf and locked revert, claimed == false, revoked == true, owner retained
    function test_13_revokeBurns() public {
        uint256 id = _claimAs(HOLDER_PK, target, "alpha");
        vm.expectEmit(true, true, false, false, address(p));
        emit BuildPassport.Revoked(target, holder);
        _revokeAsHolder();
        _expectNonexistent(id);
        p.ownerOf(id);
        _expectNonexistent(id);
        p.locked(id);
        (bool claimed, address owner, bytes32 nameHash, , bool verified, , bool revoked) = p.resolve(target);
        assertFalse(claimed);
        assertTrue(revoked);
        assertEq(owner, holder);
        assertEq(nameHash, bytes32(0));
        assertFalse(verified);
        assertEq(p.balanceOf(holder), 0);
        // revoke errors
        vm.prank(holder);
        vm.expectRevert(abi.encodeWithSelector(BuildPassport.AlreadyRevoked.selector, target));
        p.revoke(target);
        vm.expectRevert(BuildPassport.NotClaimed.selector);
        p.revoke(target2);
        vm.expectRevert(BuildPassport.ZeroAddress.selector);
        p.revoke(address(0));
    }

    // 15 revoke frees the name for a different contract
    function test_15_revokeFreesName() public {
        _claimAs(HOLDER_PK, target, "alpha");
        _revokeAsHolder();
        assertEq(p.nameOwner(keccak256("alpha")), 0);
        assertEq(_claimAs(OTHER_PK, target2, "alpha"), _id(target2));
        assertEq(p.nameOwner(keccak256("alpha")), _id(target2));
    }

    // 16 third-party claim after revoke reverts AlreadyRevoked
    function test_16_thirdPartyAfterRevoke() public {
        _claimAs(HOLDER_PK, target, "alpha");
        _revokeAsHolder();
        _claimExpectRevert(OTHER_PK, target, "beta", 0, block.timestamp + 1 hours,
            abi.encodeWithSelector(BuildPassport.AlreadyRevoked.selector, target));
        assertEq(p.nonces(other), 0);
    }

    // 17 last holder re-claims
    function test_17_lastHolderReclaims() public {
        uint256 id = _claimAs(HOLDER_PK, target, "alpha");
        _revokeAsHolder();
        _claimAs(HOLDER_PK, target, "beta");
        assertEq(p.ownerOf(id), holder);
        assertTrue(p.locked(id));
        (bool claimed, , bytes32 nameHash, , , , bool revoked) = p.resolve(target);
        assertTrue(claimed);
        assertFalse(revoked);
        assertEq(nameHash, keccak256("beta"));
    }

    // 18 re-claim preserves attested, revocationCount == 1, totalClaims unchanged
    function test_18_reclaimPreserves() public {
        _claimAs(HOLDER_PK, target, "alpha");
        p.attest(target, true);
        assertEq(p.revocations(target), 0);
        _revokeAsHolder();
        _claimAs(HOLDER_PK, target, "alpha"); // same name is fine: revoke freed it
        (, , , bool attested, , , ) = p.resolve(target);
        assertTrue(attested);
        assertEq(p.revocations(target), 1);
        assertEq(p.totalClaims(), 1);
    }

    // 19 re-claim with the pre-revoke signature reverts BadSignature (nonce consumed)
    function test_19_preRevokeSignatureDead() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(HOLDER_PK, target, "alpha", 0, deadline);
        vm.prank(holder);
        p.claim(target, "alpha", COMMIT, deadline, sig);
        _revokeAsHolder();
        vm.prank(holder);
        vm.expectRevert(BuildPassport.BadSignature.selector);
        p.claim(target, "alpha", COMMIT, deadline, sig);
    }

    // 20 Locked emitted exactly once per mint
    function test_20_lockedOncePerMint() public {
        uint256 id = _id(target);
        vm.recordLogs();
        _claimAs(HOLDER_PK, target, "alpha");
        _revokeAsHolder();
        _claimAs(HOLDER_PK, target, "beta");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(_countLocked(logs, id), 2);
        bytes32 unlocked = keccak256("Unlocked(uint256)");
        for (uint256 i; i < logs.length; i++) assertTrue(logs[i].topics[0] != unlocked);
    }

    // 22 attestation made before revoke is still true after re-claim (+ attest event, revoked attest, batch)
    function test_22_attestSurvivesRevoke() public {
        _claimAs(HOLDER_PK, target, "alpha");
        vm.expectEmit(true, true, false, true, address(p));
        emit BuildPassport.Attested(target, admin, true);
        p.attest(target, true);
        _revokeAsHolder();
        (, , , bool attestedWhileRevoked, , , ) = p.resolve(target);
        assertTrue(attestedWhileRevoked);
        _claimAs(HOLDER_PK, target, "beta");
        (, , , bool attested, , , ) = p.resolve(target);
        assertTrue(attested);

        // attestBatch: flips several, gated, atomic on an unclaimed entry
        _claimAs(OTHER_PK, target2, "gamma");
        address[] memory both = new address[](2);
        both[0] = target; both[1] = target2;
        p.attestBatch(both, false);
        (, , , bool a1, , , ) = p.resolve(target);
        (, , , bool a2, , , ) = p.resolve(target2);
        assertFalse(a1);
        assertFalse(a2);
        vm.prank(other);
        vm.expectRevert();
        p.attestBatch(both, true);
        address[] memory bad = new address[](2);
        bad[0] = target; bad[1] = makeAddr("unclaimed");
        vm.expectRevert(BuildPassport.NotClaimed.selector);
        p.attestBatch(bad, true);
        (, , , bool a3, , , ) = p.resolve(target);
        assertFalse(a3);
    }

    // 25 locked() never returns false (across mint, re-mint)
    function test_25b_lockedNeverFalse() public {
        uint256 id = _claimAs(HOLDER_PK, target, "alpha");
        assertTrue(p.locked(id));
        _revokeAsHolder();
        _claimAs(HOLDER_PK, target, "beta");
        assertTrue(p.locked(id));
        assertFalse(p.supportsInterface(0xffffffff));
    }

    // 27 tokenURI decodes to valid JSON
    function test_27_tokenURIJson() public {
        uint256 id = _claimAs(HOLDER_PK, target, "roski-app");
        p.attest(target, true);
        string memory uri = p.tokenURI(id);
        bytes memory prefix = bytes("data:application/json;base64,");
        bytes memory u = bytes(uri);
        for (uint256 i; i < prefix.length; i++) assertEq(u[i], prefix[i]);
        bytes memory b64 = new bytes(u.length - prefix.length);
        for (uint256 i; i < b64.length; i++) b64[i] = u[i + prefix.length];
        string memory json = string(_b64decode(b64));
        assertEq(vm.parseJsonString(json, ".name"), "roski-app");
        assertEq(vm.parseJsonString(json, ".description"), "Roski Build Passport");
        assertEq(vm.parseJsonAddress(json, ".attributes[0].value"), target);
        assertEq(vm.parseJsonAddress(json, ".attributes[1].value"), holder);
        assertTrue(vm.parseJsonBool(json, ".attributes[2].value"));
        assertEq(vm.parseJsonUint(json, ".attributes[3].value"), block.timestamp);
        assertEq(vm.parseJsonUint(json, ".attributes[4].value"), 0);
        _revokeAsHolder();
        _expectNonexistent(id);
        p.tokenURI(id);
    }

    // 29 re-claim restores the same id
    function test_29_reclaimSameId() public {
        uint256 expected = _id(target);
        assertEq(_claimAs(HOLDER_PK, target, "alpha"), expected);
        _revokeAsHolder();
        assertEq(_claimAs(HOLDER_PK, target, "beta"), expected);
        assertEq(p.ownerOf(expected), holder);
        assertTrue(p.locked(expected));
        assertEq(p.balanceOf(holder), 1);
    }

    // 30 owner() returning a dirty 32-byte word does not revert claim; ownerVerified == false
    function test_30_dirtyOwnerWord() public {
        address t = address(new DirtyOwnerTarget(holder));
        // sanity: the raw return really is one word with the holder in the low 160 bits and bit 160 set
        (bool ok, bytes memory ret) = t.staticcall(abi.encodeWithSignature("owner()"));
        assertTrue(ok);
        assertEq(ret.length, 32);
        assertEq(uint256(bytes32(ret)) >> 160, 1);
        assertEq(address(uint160(uint256(bytes32(ret)))), holder);

        vm.expectEmit(true, true, false, true, address(p));
        emit BuildPassport.Claimed(t, holder, "alpha", COMMIT, false);
        uint256 id = _claimAs(HOLDER_PK, t, "alpha");
        assertEq(p.ownerOf(id), holder);
        assertFalse(_verified(t));
    }

    // 33 nameOf returns the new name after a re-claim
    function test_33_nameOfAfterReclaim() public {
        _claimAs(HOLDER_PK, target, "alpha");
        _revokeAsHolder();
        _claimAs(HOLDER_PK, target, "beta");
        assertEq(p.nameOf(target), "beta");
        assertEq(p.nameOwner(keccak256("alpha")), 0);
    }

    // 34 nameOf returns "" after revoke
    function test_34_nameOfAfterRevoke() public {
        _claimAs(HOLDER_PK, target, "alpha");
        _revokeAsHolder();
        assertEq(p.nameOf(target), "");
        assertEq(p.nameOf(target2), ""); // never claimed
    }

    // pause/unpause role gate (supports test 23)
    function test_pauseRoleGate() public {
        vm.prank(other);
        vm.expectRevert();
        p.pause();
        p.pause();
        vm.prank(other);
        vm.expectRevert();
        p.unpause();
        p.unpause();
        assertFalse(p.paused());
    }

    // ------------------------------------------------------------------ fuzz

    /// Fuzz 1: name validation — accepted iff 1..64 bytes of [a-z0-9-] with no leading/trailing hyphen.
    function testFuzz_nameValidation(bytes memory raw) public {
        string memory name = string(raw);
        bool valid = _refValid(raw);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(HOLDER_PK, target, name, 0, deadline);
        vm.prank(holder);
        if (!valid) vm.expectRevert(BuildPassport.InvalidName.selector);
        p.claim(target, name, COMMIT, deadline, sig);
        if (valid) assertEq(p.nameOf(target), name);
    }

    /// Fuzz 1b: the same property over strings built only from the allowed alphabet (dense valid cases).
    function testFuzz_nameValidationAlphabet(uint8 len, uint256 seed) public {
        bytes memory alphabet = "abcdefghijklmnopqrstuvwxyz0123456789-";
        len = uint8(bound(len, 0, 70));
        bytes memory raw = new bytes(len);
        for (uint256 i; i < len; i++) raw[i] = alphabet[uint256(keccak256(abi.encode(seed, i))) % alphabet.length];
        testFuzz_nameValidation(raw);
    }

    /// Fuzz 2: deadline — accepted iff block.timestamp <= deadline.
    function testFuzz_deadline(uint64 nowTs, uint64 deadline) public {
        vm.warp(nowTs);
        bytes memory sig = _sign(HOLDER_PK, target, "alpha", 0, deadline);
        vm.prank(holder);
        if (uint256(nowTs) > uint256(deadline)) vm.expectRevert(BuildPassport.Expired.selector);
        p.claim(target, "alpha", COMMIT, deadline, sig);
    }

    function _refValid(bytes memory b) internal pure returns (bool) {
        if (b.length == 0 || b.length > 64 || b[0] == "-" || b[b.length - 1] == "-") return false;
        for (uint256 i; i < b.length; i++) {
            bytes1 c = b[i];
            if (!((c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c == "-")) return false;
        }
        return true;
    }

    function _b64decode(bytes memory data) internal pure returns (bytes memory out) {
        bytes memory table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        uint8[128] memory rev;
        for (uint8 i; i < 64; i++) rev[uint8(table[i])] = i;
        uint256 pad;
        if (data.length > 0 && data[data.length - 1] == "=") pad++;
        if (data.length > 1 && data[data.length - 2] == "=") pad++;
        out = new bytes(data.length / 4 * 3 - pad);
        uint256 o;
        for (uint256 i; i < data.length; i += 4) {
            uint256 n = (uint256(rev[uint8(data[i])]) << 18) | (uint256(rev[uint8(data[i + 1])]) << 12)
                | (uint256(data[i + 2] == "=" ? 0 : rev[uint8(data[i + 2])]) << 6)
                | uint256(data[i + 3] == "=" ? 0 : rev[uint8(data[i + 3])]);
            if (o < out.length) out[o++] = bytes1(uint8(n >> 16));
            if (o < out.length) out[o++] = bytes1(uint8(n >> 8));
            if (o < out.length) out[o++] = bytes1(uint8(n));
        }
    }
}
