// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test, Vm} from "forge-std/Test.sol";
import {RoskiDirectory} from "../src/RoskiDirectory.sol";
import {BuildPassport} from "../src/BuildPassport.sol";
import {OwnedTarget, NoOwnerTarget} from "./BuildPassport.t.sol";

/// A contract that names itself through the directory (tier SELF).
contract SelfNamer {
    function name(RoskiDirectory d, string calldata label) external {
        d.propose(address(this), label);
    }
}

contract RoskiDirectoryTest is Test {
    BuildPassport internal p;
    RoskiDirectory internal d;

    uint256 internal constant HOLDER_PK = 0xA11CE;
    address internal holder;
    address internal admin = address(0xAD);
    address internal stranger = address(0x5157);
    address internal proposer = address(0xB0B);

    address internal verifiedC; // passport, owner() == claimant
    address internal declaredC; // passport, no owner()
    address internal plainC; // no passport

    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );
    bytes32 internal constant COMMIT = keccak256("commit-v1");

    function setUp() public {
        vm.chainId(1990);
        holder = vm.addr(HOLDER_PK);
        p = new BuildPassport();
        d = new RoskiDirectory(address(p), admin);
        verifiedC = address(new OwnedTarget(holder));
        declaredC = address(new NoOwnerTarget());
        plainC = address(new NoOwnerTarget());
        _claimAs(HOLDER_PK, verifiedC, "verified-one");
        _claimAs(HOLDER_PK, declaredC, "declared-one");
    }

    // ---------------------------------------------------------------- helpers

    function _claimAs(uint256 pk, address contractAddr, string memory name) internal {
        address who = vm.addr(pk);
        uint256 deadline = block.timestamp + 1 hours;
        bytes32 ds = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("Roski"),
                keccak256("1"),
                block.chainid,
                address(p)
            )
        );
        bytes32 sh = keccak256(
            abi.encode(CLAIM_TYPEHASH, contractAddr, who, keccak256(bytes(name)), COMMIT, p.nonces(who), deadline)
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        vm.prank(who);
        p.claim(contractAddr, name, COMMIT, deadline, abi.encodePacked(r, s, v));
    }

    // ---------------------------------------------------------------- constructor

    function test_constructor_sets_passport_admin_and_names_itself_at_tier_self() public view {
        assertEq(address(d.passport()), address(p));
        assertEq(d.admin(), admin);
        (string memory name, uint8 tier) = d.nameOf(address(d));
        assertEq(name, "roski-directory");
        assertEq(tier, d.TIER_SELF());
    }

    function test_constructor_rejects_zero_addresses() public {
        vm.expectRevert(RoskiDirectory.ZeroAddress.selector);
        new RoskiDirectory(address(0), admin);
        vm.expectRevert(RoskiDirectory.ZeroAddress.selector);
        new RoskiDirectory(address(p), address(0));
    }

    // ---------------------------------------------------------------- tiers

    function test_tier_unnamed_for_contract_without_passport_or_proposal() public view {
        assertEq(d.tierOf(plainC), d.TIER_UNNAMED());
        (string memory name, uint8 tier) = d.nameOf(plainC);
        assertEq(name, "");
        assertEq(tier, 255);
    }

    function test_tier_proposed_when_a_stranger_proposes() public {
        vm.prank(proposer);
        d.propose(plainC, "plain-contract");
        assertEq(d.tierOf(plainC), d.TIER_PROPOSED());
        (string memory name,) = d.nameOf(plainC);
        assertEq(name, "plain-contract");
    }

    function test_tier_self_when_the_contract_proposes_its_own_name() public {
        SelfNamer s = new SelfNamer();
        s.name(d, "self-namer");
        assertEq(d.tierOf(address(s)), d.TIER_SELF());
    }

    function test_tier_self_for_passport_whose_owner_did_not_match() public view {
        assertEq(d.tierOf(declaredC), d.TIER_SELF());
        (string memory name,) = d.nameOf(declaredC);
        assertEq(name, "declared-one");
    }

    function test_tier_owner_for_owner_verified_passport() public view {
        assertEq(d.tierOf(verifiedC), d.TIER_OWNER());
        (string memory name,) = d.nameOf(verifiedC);
        assertEq(name, "verified-one");
    }

    function test_tier_attested_when_passport_is_attested() public {
        p.attest(verifiedC, true); // this test contract deployed p, so it holds ATTESTOR_ROLE
        assertEq(d.tierOf(verifiedC), d.TIER_ATTESTED());
    }

    function test_passport_name_wins_over_a_proposal() public {
        vm.prank(proposer);
        d.propose(verifiedC, "someone-else");
        (string memory name, uint8 tier) = d.nameOf(verifiedC);
        assertEq(name, "verified-one");
        assertEq(tier, d.TIER_OWNER());
    }

    function test_revoked_passport_falls_back_to_proposal_or_unnamed() public {
        vm.prank(holder);
        p.revoke(declaredC);
        assertEq(d.tierOf(declaredC), d.TIER_UNNAMED());
        vm.prank(proposer);
        d.propose(declaredC, "after-revoke");
        assertEq(d.tierOf(declaredC), d.TIER_PROPOSED());
    }

    // ---------------------------------------------------------------- labels

    function test_label_too_short_reverts() public {
        vm.expectRevert(RoskiDirectory.LabelTooShort.selector);
        d.propose(plainC, "ab");
        vm.expectRevert(RoskiDirectory.LabelTooShort.selector);
        d.propose(plainC, "");
    }

    function test_label_too_long_reverts_and_32_is_accepted() public {
        vm.expectRevert(RoskiDirectory.LabelTooLong.selector);
        d.propose(plainC, "abcdefghijklmnopqrstuvwxyz0123456"); // 33
        d.propose(plainC, "abcdefghijklmnopqrstuvwxyz012345"); // 32
        assertEq(d.tierOf(plainC), d.TIER_PROPOSED());
    }

    function test_label_uppercase_space_or_symbol_reverts() public {
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "Plain");
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "plain name");
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "plain_name");
    }

    function test_label_leading_or_trailing_hyphen_reverts() public {
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "-plain");
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "plain-");
    }

    function test_label_shaped_like_hex_reverts() public {
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "0x3c70e3ae2fc985bd41d47249a4668c"); // 32 chars, all hex
        vm.expectRevert(RoskiDirectory.LabelNotNormalized.selector);
        d.propose(plainC, "0xdeadbeef");
        d.propose(plainC, "0x-labs"); // not pure hex, accepted
    }

    // ---------------------------------------------------------------- targets

    function test_propose_rejects_zero_target_and_externally_owned_accounts() public {
        vm.expectRevert(RoskiDirectory.ZeroAddress.selector);
        d.propose(address(0), "nobody");
        vm.expectRevert(RoskiDirectory.NotAContract.selector);
        d.propose(stranger, "a-wallet");
    }

    // ---------------------------------------------------------------- overwrite permissions

    function test_stranger_cannot_overwrite_a_proposal() public {
        vm.prank(proposer);
        d.propose(plainC, "first-name");
        vm.prank(stranger);
        vm.expectRevert(RoskiDirectory.NotProposerOrAdmin.selector);
        d.propose(plainC, "second-name");
    }

    function test_proposer_admin_and_target_can_overwrite() public {
        SelfNamer s = new SelfNamer();
        vm.prank(proposer);
        d.propose(address(s), "first-name");
        vm.prank(proposer);
        d.propose(address(s), "second-name");
        vm.prank(admin);
        d.propose(address(s), "admin-name");
        (address who,, string memory label) = d.proposalOf(address(s));
        assertEq(who, admin);
        assertEq(label, "admin-name");
        s.name(d, "own-name");
        assertEq(d.tierOf(address(s)), d.TIER_SELF());
    }

    // ---------------------------------------------------------------- batch

    function _batch(uint256 n) internal returns (address[] memory t, string[] memory l) {
        t = new address[](n);
        l = new string[](n);
        for (uint256 i; i < n; ++i) {
            t[i] = address(new NoOwnerTarget());
            l[i] = string.concat("batch-", vm.toString(i));
        }
    }

    function test_proposeMany_accepts_64() public {
        (address[] memory t, string[] memory l) = _batch(64);
        vm.prank(proposer);
        d.proposeMany(t, l);
        assertEq(d.tierOf(t[63]), d.TIER_PROPOSED());
        (string memory name,) = d.nameOf(t[63]);
        assertEq(name, "batch-63");
    }

    function test_proposeMany_rejects_65_and_length_mismatch() public {
        (address[] memory t, string[] memory l) = _batch(65);
        vm.expectRevert(RoskiDirectory.BatchTooLarge.selector);
        d.proposeMany(t, l);
        string[] memory short = new string[](64);
        address[] memory t64 = new address[](64);
        string[] memory l63 = new string[](63);
        t64[0] = t[0];
        short[0] = l[0];
        vm.expectRevert(RoskiDirectory.LengthMismatch.selector);
        d.proposeMany(t64, l63);
    }

    // ---------------------------------------------------------------- withdraw

    function test_withdraw_by_proposer_or_admin_only() public {
        vm.prank(proposer);
        d.propose(plainC, "to-withdraw");
        vm.prank(stranger);
        vm.expectRevert(RoskiDirectory.NotProposerOrAdmin.selector);
        d.withdraw(plainC);
        vm.prank(proposer);
        d.withdraw(plainC);
        assertEq(d.tierOf(plainC), d.TIER_UNNAMED());

        vm.prank(proposer);
        d.propose(plainC, "again");
        vm.prank(admin);
        d.withdraw(plainC);
        assertEq(d.tierOf(plainC), d.TIER_UNNAMED());
    }

    function test_withdraw_without_proposal_reverts() public {
        vm.expectRevert(RoskiDirectory.NoProposal.selector);
        d.withdraw(plainC);
    }

    // ---------------------------------------------------------------- admin

    function test_setAdmin_only_admin_and_not_zero() public {
        vm.prank(stranger);
        vm.expectRevert(RoskiDirectory.NotAdmin.selector);
        d.setAdmin(stranger);
        vm.prank(admin);
        vm.expectRevert(RoskiDirectory.ZeroAddress.selector);
        d.setAdmin(address(0));
        vm.expectEmit(true, true, false, false, address(d));
        emit RoskiDirectory.AdminChanged(admin, stranger);
        vm.prank(admin);
        d.setAdmin(stranger);
        assertEq(d.admin(), stranger);
    }

    // ---------------------------------------------------------------- events

    function test_propose_emits_NameProposed() public {
        vm.expectEmit(true, true, false, true, address(d));
        emit RoskiDirectory.NameProposed(plainC, proposer, "plain-contract");
        vm.prank(proposer);
        d.propose(plainC, "plain-contract");
    }

    function test_withdraw_emits_ProposalWithdrawn() public {
        vm.prank(proposer);
        d.propose(plainC, "plain-contract");
        vm.expectEmit(true, true, false, false, address(d));
        emit RoskiDirectory.ProposalWithdrawn(plainC, admin);
        vm.prank(admin);
        d.withdraw(plainC);
    }

    // ---------------------------------------------------------------- robustness

    function testFuzz_tierOf_never_reverts(address target) public view {
        uint8 t = d.tierOf(target);
        assertTrue(t <= 3 || t == 255);
        d.nameOf(target);
    }

    function test_tierOf_survives_a_passport_that_reverts() public {
        RoskiDirectory broken = new RoskiDirectory(address(new NoOwnerTarget()), admin); // no resolve()
        assertEq(broken.tierOf(plainC), broken.TIER_UNNAMED());
        assertEq(broken.tierOf(address(broken)), broken.TIER_SELF());
    }
}
