// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {RoskiGate} from "../src/RoskiGate.sol";
import {BuildPassport} from "../src/BuildPassport.sol";
import {ValidatorNames} from "../src/ValidatorNames.sol";
import {OwnedTarget} from "./BuildPassport.t.sol";

/// One configurable mock serves as passport (nameOf), validators (nameOfValidator), resolver (resolve) and token
/// (balanceOf). Mode picks how it answers, so every dependency can be made to revert, burn gas or return garbage.
contract MockDep {
    enum Mode { Normal, Revert, Empty, Short, BadOffset, HugeLength, Burn, Bomb }

    Mode public mode;
    mapping(address => string) public text;
    mapping(address => uint256) public bal;

    function setMode(Mode m) external { mode = m; }
    function setText(address a, string calldata s) external { text[a] = s; }
    function setBal(address a, uint256 b) external { bal[a] = b; }

    function nameOf(address a) external view returns (string memory) { _misbehave(); return text[a]; }
    function nameOfValidator(address a) external view returns (string memory) { _misbehave(); return text[a]; }
    function resolve(address a) external view returns (string memory) { _misbehave(); return text[a]; }
    function balanceOf(address a) external view returns (uint256) { _misbehave(); return bal[a]; }

    function _misbehave() internal view {
        Mode m = mode;
        if (m == Mode.Normal) return;
        if (m == Mode.Revert) revert("nope");
        if (m == Mode.Burn) { uint256 i; while (true) { unchecked { ++i; } } }
        assembly {
            switch m
            case 2 { return(0, 0) }                                       // Empty
            case 3 { mstore(0, 0x20) return(0, 31) }                      // Short: 31 bytes
            case 4 { mstore(0, 0xffffffff) mstore(32, 5) return(0, 64) }  // BadOffset
            case 5 { mstore(0, 0x20) mstore(32, not(0)) return(0, 64) }   // HugeLength
            default { mstore(0, 0x20) mstore(32, 90048) return(0, 90112) } // Bomb: a valid 88 KiB string
        }
    }
}

abstract contract GateBase is Test {
    MockDep internal pass;
    MockDep internal vals;
    MockDep internal res;
    MockDep internal tok;
    RoskiGate internal gate;
    uint256 internal constant THRESHOLD = 25_000_000;   // 25 QUSDC, 6 decimals (D-022)

    address internal namedC = address(0xC0FFEE);        // a contract with a passport name
    address internal namedV = address(0xBEEF);          // a validator with a name
    address internal stranger = address(0xDEAD);

    function setUp() public virtual {
        pass = new MockDep(); vals = new MockDep(); res = new MockDep(); tok = new MockDep();
        pass.setText(namedC, "roski-app");
        vals.setText(namedV, "qie-node-1");
        gate = new RoskiGate(address(pass), address(vals), address(res), address(tok), THRESHOLD);
    }
}

contract RoskiGateTest is GateBase {
    function test_tier_named_true_via_passport_or_validator_false_for_stranger() public view {
        assertTrue(gate.isEligible(namedC, 1));
        assertTrue(gate.isEligible(namedV, 1));
        assertFalse(gate.isEligible(stranger, 1));
    }

    function test_tier_pro_threshold_boundary_equal_passes() public {
        tok.setBal(namedC, THRESHOLD);
        assertTrue(gate.isEligible(namedC, 2));
        tok.setBal(namedC, THRESHOLD - 1);
        assertFalse(gate.isEligible(namedC, 2));
    }

    function test_tier_pro_needs_a_name_even_with_huge_balance() public {
        tok.setBal(stranger, type(uint256).max);
        assertFalse(gate.isEligible(stranger, 2));
        tok.setBal(namedC, type(uint256).max);
        assertTrue(gate.isEligible(namedC, 2));
        assertTrue(gate.isEligible(namedC, 1));
    }

    function test_tier_protocol_via_qie_id_or_validator_name() public {
        tok.setBal(namedC, THRESHOLD);
        tok.setBal(namedV, THRESHOLD);
        assertFalse(gate.isEligible(namedC, 3));            // passport name, balance, no QIE ID
        res.setText(namedC, "alice.qie");
        assertTrue(gate.isEligible(namedC, 3));             // + QIE ID
        assertTrue(gate.isEligible(namedV, 3));             // validator name stands in for QIE ID
        tok.setBal(namedV, THRESHOLD - 1);
        assertFalse(gate.isEligible(namedV, 3));            // still needs the balance
    }

    function test_unknown_tier_ids_are_false() public {
        tok.setBal(namedV, type(uint256).max);
        res.setText(namedV, "x");
        uint8[4] memory bad = [uint8(0), 4, 42, 255];
        for (uint256 i; i < bad.length; ++i) assertFalse(gate.isEligible(namedV, bad[i]));
    }

    function test_zero_qusdc_skipped_balance_reads_max() public {
        RoskiGate g = new RoskiGate(address(pass), address(vals), address(res), address(0), THRESHOLD);
        assertTrue(g.isEligible(namedC, 2));
        assertFalse(g.isEligible(stranger, 2));             // a skipped criterion never grants a name
        (,,, uint256 b) = g.describe(stranger);
        assertEq(b, type(uint256).max);
    }

    function test_zero_resolver_skipped() public {
        RoskiGate g = new RoskiGate(address(pass), address(vals), address(0), address(tok), THRESHOLD);
        tok.setBal(namedC, THRESHOLD);
        assertTrue(g.isEligible(namedC, 3));
        (,, bool qid,) = g.describe(stranger);
        assertTrue(qid);
    }

    /// D-024: passport and validators are required; skipping either would make everyone "named".
    function test_constructor_rejects_zero_passport_or_validators() public {
        vm.expectRevert(RoskiGate.ZeroAddress.selector);
        new RoskiGate(address(0), address(vals), address(res), address(tok), THRESHOLD);
        vm.expectRevert(RoskiGate.ZeroAddress.selector);
        new RoskiGate(address(pass), address(0), address(res), address(tok), THRESHOLD);
    }

    function test_reverting_dependencies_resolve_false_not_revert() public {
        tok.setBal(namedC, THRESHOLD);
        pass.setMode(MockDep.Mode.Revert);
        assertFalse(gate.isEligible(namedC, 1));            // its only name source reverts
        assertTrue(gate.isEligible(namedV, 1));             // the other source still counts
        pass.setMode(MockDep.Mode.Normal);
        tok.setMode(MockDep.Mode.Revert);
        assertFalse(gate.isEligible(namedC, 2));
        assertTrue(gate.isEligible(namedC, 1));
        tok.setMode(MockDep.Mode.Normal);
        res.setText(namedC, "alice.qie");
        res.setMode(MockDep.Mode.Revert);
        assertFalse(gate.isEligible(namedC, 3));
    }

    /// A failed balance read is "false", even with a zero threshold (it is not a balance of 0 >= 0).
    function test_failed_balance_read_is_false_even_with_zero_threshold() public {
        RoskiGate g = new RoskiGate(address(pass), address(vals), address(res), address(tok), 0);
        assertTrue(g.isEligible(namedC, 2));
        tok.setMode(MockDep.Mode.Empty);
        assertFalse(g.isEligible(namedC, 2));
        (,,, uint256 b) = g.describe(namedC);
        assertEq(b, 0);
    }

    function test_garbage_return_data_resolves_false() public {
        MockDep.Mode[4] memory modes =
            [MockDep.Mode.Empty, MockDep.Mode.Short, MockDep.Mode.BadOffset, MockDep.Mode.HugeLength];
        for (uint256 i; i < modes.length; ++i) {
            pass.setMode(modes[i]);
            assertFalse(gate.isEligible(namedC, 1));
            (bool hasName,,,) = gate.describe(namedC);
            assertFalse(hasName);
        }
    }

    function test_gas_burning_dependency_is_capped_and_false() public {
        pass.setMode(MockDep.Mode.Burn);
        uint256 g = gasleft();
        bool ok = gate.isEligible(namedC, 1);
        uint256 used = g - gasleft();
        assertFalse(ok);
        assertLt(used, 2 * 30_000 + 15_000);                 // 30k cap on the burner + the validators call
    }

    /// A valid 88 KiB answer (about all the callee's 30k cap can pay for) is read as "has a name" while the gate
    /// copies two words. Copying it would cost the gate ~27k memory expansion + ~8k copy on top of the callee's 30k.
    function test_large_answer_read_without_copying_it() public {
        pass.setMode(MockDep.Mode.Bomb);
        uint256 g = gasleft();
        bool ok = gate.isEligible(namedC, 1);
        uint256 used = g - gasleft();
        emit log_named_uint("88 KiB answer, gate total", used);
        assertTrue(ok);
        assertLt(used, 50_000);                               // measured 41,477; the copy-everything mutant 73,991
    }

    function test_describe_three_kinds_of_address() public {
        tok.setBal(namedC, 7);
        res.setText(namedC, "alice.qie");
        (bool n, bool v, bool q, uint256 b) = gate.describe(namedC);
        assertTrue(n); assertFalse(v); assertTrue(q); assertEq(b, 7);
        (n, v, q, b) = gate.describe(namedV);
        assertFalse(n); assertTrue(v); assertFalse(q); assertEq(b, 0);
        (n, v, q, b) = gate.describe(stranger);
        assertFalse(n); assertFalse(v); assertFalse(q); assertEq(b, 0);
    }

    function test_gas_tier_pro_warm_mocks_within_45k() public {
        tok.setBal(namedV, THRESHOLD);
        gate.isEligible(namedV, 2);                          // warm the mocks and their slots
        uint256 g = gasleft();
        bool ok = gate.isEligible(namedV, 2);                // worst named path: passport miss, validator hit
        uint256 used = g - gasleft();
        assertTrue(ok);
        assertLe(used, 45_000);
        emit log_named_uint("isEligible tier 2, warm", used);
    }

    /// Never reverts: any tier, any dependency behaviour, any address.
    function testFuzz_isEligible_never_reverts(address who, uint8 tier, uint8 m1, uint8 m2, uint8 m3, uint8 m4) public {
        pass.setMode(MockDep.Mode(m1 % 8)); vals.setMode(MockDep.Mode(m2 % 8));
        res.setMode(MockDep.Mode(m3 % 8)); tok.setMode(MockDep.Mode(m4 % 8));
        (bool ok,) = address(gate).call(abi.encodeCall(RoskiGate.isEligible, (who, tier)));
        assertTrue(ok);
        (ok,) = address(gate).call(abi.encodeCall(RoskiGate.describe, (who)));
        assertTrue(ok);
    }
}

/// Against the real contracts (not mocks): their actual nameOf / nameOfValidator ABI.
contract RoskiGateRealDepsTest is Test {
    uint256 internal constant PK = 0xA11CE;
    BuildPassport internal p;
    ValidatorNames internal vn;
    RoskiGate internal g;
    address internal holder;

    function setUp() public {
        vm.chainId(1990);
        holder = vm.addr(PK);
        p = new BuildPassport();
        vn = new ValidatorNames();
        g = new RoskiGate(address(p), address(vn), address(0), address(0), 25_000_000);
    }

    function _claim(address target, string memory name) internal {
        uint256 dl = block.timestamp + 1 hours;
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)));
        bytes32 sh = keccak256(abi.encode(
            keccak256("Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"),
            target, holder, keccak256(bytes(name)), bytes32(0), p.nonces(holder), dl));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(PK, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        vm.prank(holder);
        p.claim(target, name, bytes32(0), dl, abi.encodePacked(r, s, v));
    }

    function _attest(string memory name) internal {
        uint64 dl = uint64(block.timestamp + 1 hours);
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("RoskiValidators"), keccak256("1"), block.chainid, address(vn)));
        bytes32 sh = vn.hashClaim(ValidatorNames.Claim(holder, keccak256(bytes(name)), vn.nonces(holder), dl));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(PK, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        vm.prank(holder);
        vn.attest(name, dl, abi.encodePacked(r, s, v));
    }

    function test_real_passport_name_counts_until_revoked() public {
        address target = address(new OwnedTarget(holder));
        assertFalse(g.isEligible(target, 1));
        _claim(target, "roski-app");
        assertTrue(g.isEligible(target, 1));
        assertTrue(g.isEligible(target, 3));                // qusdc + resolver skipped
        assertFalse(g.isEligible(holder, 1));               // the holder EOA itself has no name
        p.revoke(target);                                   // admin (this test) revokes -> nameOf "" -> not named
        assertFalse(g.isEligible(target, 1));
    }

    function test_real_validator_name_counts() public {
        _attest("qie-node-1");
        (bool n, bool hv,,) = g.describe(holder);
        assertFalse(n);
        assertTrue(hv);
        assertTrue(g.isEligible(holder, 3));
    }
}
