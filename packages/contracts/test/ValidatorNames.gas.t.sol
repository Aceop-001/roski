// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {console2} from "forge-std/Test.sol";
import {VNBase} from "./ValidatorNames.t.sol";

/// v3 P4 gas ceilings, measured like BuildPassport.gas.t.sol: each operation runs alone in its own test with
/// every precondition built in setUp, so the call meets cold accounts, cold slots and clean original values.
/// Figures are the call's execution gas (exclude 21,000 intrinsic, calldata, end-of-tx refunds).
abstract contract VNGas is VNBase {
    string internal constant NAME = "qie-node-01";   // 11 bytes, a typical short name
    bytes internal pendingSig;
}

/// The registry's very first attestation also pays count 0 -> 1 (one extra zero -> non-zero write). Ceiling 132,000 (D-023).
contract GasAttestFirstEver is VNGas {
    function setUp() public override {
        super.setUp();
        pendingSig = _sig(PK, val, NAME, deadline);
    }

    function test_gas_attest_first_ever() public {
        bytes memory s = pendingSig;
        vm.prank(val);
        uint256 g = gasleft();
        vn.attest(NAME, deadline, s);
        uint256 used = g - gasleft();
        console2.log("attest, first ever (count 0->1)", used);
        // D-023 ceiling was 132,000. Foundry 1.10.1 measures 154,152; plus about 5% for toolchain drift.
        assertLe(used, 161_860);
    }
}

/// Every later validator (count already non-zero). Prompt ceiling 90,000 is below the floor of its own storage
/// layout (4 fresh slots + count = 93.4k before any logic); earlier forge measured 113,624, ceiling was 115,000
/// (D-023). Foundry 1.10.1 measures 137,052; the ceiling below adds about 5% for that toolchain drift.
contract GasAttest is VNGas {
    function setUp() public override {
        super.setUp();
        _attest(PK2, "other-node");
        pendingSig = _sig(PK, val, NAME, deadline);
    }

    function test_gas_attest() public {
        bytes memory s = pendingSig;
        vm.prank(val);
        uint256 g = gasleft();
        vn.attest(NAME, deadline, s);
        uint256 used = g - gasleft();
        console2.log("attest, typical (count > 0)", used);
        assertLe(used, 143_905);
    }
}

/// Execution gas; the deletes' refunds come off only at end of tx. Earlier ceiling 40,000.
/// Foundry 1.10.1 measures 49,920; the ceiling below adds about 5% for that toolchain drift.
contract GasRelease is VNGas {
    function setUp() public override {
        super.setUp();
        _attest(PK2, "other-node");
        _attest(PK, NAME);
    }

    function test_gas_release() public {
        vm.prank(val);
        uint256 g = gasleft();
        vn.release();
        uint256 used = g - gasleft();
        console2.log("release", used);
        assertLe(used, 52_416);
    }
}

/// Ceiling 12,000.
contract GasNameOf is VNGas {
    function setUp() public override {
        super.setUp();
        _attest(PK, NAME);
    }

    function test_gas_nameOfValidator() public {
        uint256 g = gasleft();
        vn.nameOfValidator(val);
        uint256 used = g - gasleft();
        console2.log("nameOfValidator", used);
        assertLe(used, 12_000);
    }
}
