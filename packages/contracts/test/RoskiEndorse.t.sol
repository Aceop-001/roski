// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {RoskiEndorse} from "../src/RoskiEndorse.sol";

contract RoskiEndorseTest is Test {
    RoskiEndorse internal e;
    address internal alice = address(0xA11CE);
    address internal bob = address(0xB0B);
    address internal target = address(0x7A2);
    address internal target2 = address(0x7A3);

    event Endorsed(address indexed target, address indexed endorser, uint256 newCount);
    event EndorsementRevoked(address indexed target, address indexed endorser, uint256 newCount);

    function setUp() public {
        e = new RoskiEndorse();
    }

    function _endorse(address who, address t) internal {
        vm.prank(who);
        e.endorse(t);
    }

    function _revoke(address who, address t) internal {
        vm.prank(who);
        e.revoke(t);
    }

    // ---------------------------------------------------------------- endorse

    function test_fresh_target_has_zero_count() public view {
        assertEq(e.endorsementCount(target), 0);
        assertFalse(e.hasEndorsed(target, alice));
    }

    function test_endorse_happy_path() public {
        _endorse(alice, target);
        assertTrue(e.hasEndorsed(target, alice));
        assertEq(e.endorsementCount(target), 1);
    }

    function test_endorse_increments_count_per_endorser() public {
        _endorse(alice, target);
        assertEq(e.endorsementCount(target), 1);
        _endorse(bob, target);
        assertEq(e.endorsementCount(target), 2);
    }

    function test_endorse_emits_event_with_new_count() public {
        _endorse(alice, target);
        vm.expectEmit(true, true, false, true, address(e));
        emit Endorsed(target, bob, 2);
        _endorse(bob, target);
    }

    function test_double_endorse_reverts() public {
        _endorse(alice, target);
        vm.prank(alice);
        vm.expectRevert(RoskiEndorse.AlreadyEndorsed.selector);
        e.endorse(target);
        assertEq(e.endorsementCount(target), 1);
    }

    function test_self_endorse_reverts() public {
        vm.prank(target);
        vm.expectRevert(RoskiEndorse.SelfEndorsement.selector);
        e.endorse(target);
        assertEq(e.endorsementCount(target), 0);
    }

    function test_contract_cannot_endorse_itself() public {
        Selfie s = new Selfie();
        vm.expectRevert(RoskiEndorse.SelfEndorsement.selector);
        s.endorseSelf(e);
    }

    // ---------------------------------------------------------------- revoke

    function test_revoke_happy_path() public {
        _endorse(alice, target);
        _revoke(alice, target);
        assertFalse(e.hasEndorsed(target, alice));
        assertEq(e.endorsementCount(target), 0);
    }

    function test_revoke_emits_event_with_new_count() public {
        _endorse(alice, target);
        _endorse(bob, target);
        vm.expectEmit(true, true, false, true, address(e));
        emit EndorsementRevoked(target, alice, 1);
        _revoke(alice, target);
    }

    function test_revoke_when_not_endorsed_reverts() public {
        vm.prank(alice);
        vm.expectRevert(RoskiEndorse.NotEndorsed.selector);
        e.revoke(target);
    }

    function test_revoke_twice_reverts() public {
        _endorse(alice, target);
        _revoke(alice, target);
        vm.prank(alice);
        vm.expectRevert(RoskiEndorse.NotEndorsed.selector);
        e.revoke(target);
    }

    function test_revoke_only_touches_the_callers_endorsement() public {
        _endorse(alice, target);
        _endorse(bob, target);
        _revoke(alice, target);
        assertFalse(e.hasEndorsed(target, alice));
        assertTrue(e.hasEndorsed(target, bob));
        assertEq(e.endorsementCount(target), 1);
    }

    function test_stranger_cannot_revoke_someone_elses_endorsement() public {
        _endorse(alice, target);
        vm.prank(bob);
        vm.expectRevert(RoskiEndorse.NotEndorsed.selector);
        e.revoke(target);
        assertTrue(e.hasEndorsed(target, alice));
    }

    function test_re_endorse_after_revoke_succeeds() public {
        _endorse(alice, target);
        _revoke(alice, target);
        _endorse(alice, target);
        assertTrue(e.hasEndorsed(target, alice));
        assertEq(e.endorsementCount(target), 1);
    }

    // ---------------------------------------------------------------- views

    function test_hasEndorsed_true_and_false() public {
        _endorse(alice, target);
        assertTrue(e.hasEndorsed(target, alice));
        assertFalse(e.hasEndorsed(target, bob));
        assertFalse(e.hasEndorsed(target2, alice));
    }

    function test_two_endorsers_on_one_target() public {
        _endorse(alice, target);
        _endorse(bob, target);
        assertTrue(e.hasEndorsed(target, alice) && e.hasEndorsed(target, bob));
        assertEq(e.endorsementCount(target), 2);
    }

    function test_one_endorser_across_two_targets() public {
        _endorse(alice, target);
        _endorse(alice, target2);
        assertEq(e.endorsementCount(target), 1);
        assertEq(e.endorsementCount(target2), 1);
        _revoke(alice, target);
        assertEq(e.endorsementCount(target), 0);
        assertEq(e.endorsementCount(target2), 1);
    }

    function test_fresh_address_with_nothing_can_endorse() public {
        address fresh = makeAddr("fresh");
        assertEq(fresh.balance, 0);
        assertEq(fresh.code.length, 0);
        assertEq(vm.getNonce(fresh), 0);
        _endorse(fresh, target);
        assertEq(e.endorsementCount(target), 1);
    }

    function test_endorse_is_not_payable() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(e).call{value: 1}(abi.encodeCall(RoskiEndorse.endorse, (target)));
        assertFalse(ok);
        assertEq(address(e).balance, 0);
    }

    function test_constant_gas_regardless_of_existing_endorsers() public {
        for (uint160 i = 1; i <= 50; ++i) {
            _endorse(address(0x1000 + i), target);
        }
        vm.prank(alice);
        uint256 g1 = gasleft();
        e.endorse(target);
        uint256 used50 = g1 - gasleft();
        vm.prank(alice);
        g1 = gasleft();
        e.endorse(target2); // first endorser on a fresh target: count slot 0 -> 1 (costlier SSTORE)
        uint256 usedFresh = g1 - gasleft();
        assertLe(used50, usedFresh); // the 51st endorsement costs no more than the first
    }

    // ---------------------------------------------------------------- fuzz

    function testFuzz_endorse_then_revoke_round_trip(address endorser, address t) public {
        vm.assume(endorser != t);
        _endorse(endorser, t);
        assertTrue(e.hasEndorsed(t, endorser));
        assertEq(e.endorsementCount(t), 1);
        _revoke(endorser, t);
        assertFalse(e.hasEndorsed(t, endorser));
        assertEq(e.endorsementCount(t), 0);
    }

    function testFuzz_count_equals_distinct_endorsers(address a, address b, address t) public {
        vm.assume(a != b && a != t && b != t);
        _endorse(a, t);
        _endorse(b, t);
        assertEq(e.endorsementCount(t), 2);
        vm.prank(a);
        vm.expectRevert(RoskiEndorse.AlreadyEndorsed.selector);
        e.endorse(t);
    }

    function testFuzz_self_endorse_always_reverts(address who) public {
        vm.prank(who);
        vm.expectRevert(RoskiEndorse.SelfEndorsement.selector);
        e.endorse(who);
    }
}

contract Selfie {
    function endorseSelf(RoskiEndorse e) external {
        e.endorse(address(this));
    }
}
