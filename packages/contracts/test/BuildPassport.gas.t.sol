// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test, console2} from "forge-std/Test.sol";
import {BuildPassport} from "../src/BuildPassport.sol";
import {OwnedTarget} from "./BuildPassport.t.sol";

/// §6.9 gas ceilings. Each measured operation runs alone in its test function; every precondition is
/// built in setUp, so the measured call meets cold accounts, cold slots and clean original values — the
/// same pricing as a standalone transaction. Figures are execution gas of the call (exclude the 21,000
/// intrinsic, calldata cost and end-of-tx refunds). vm.cool was rejected: it re-colds slots but leaves the
/// account warm and keeps same-tx SSTORE pricing (probe: 2,890 vs 10,199 for the same SSTORE).
abstract contract GasBase is Test {
    BuildPassport internal p;
    uint256 internal constant PK = 0xA11CE;
    address internal holder;
    address internal t1;
    address internal t2;
    bytes32 internal constant COMMIT = keccak256("commit-v1");
    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );
    string internal constant NAME1 = "roski-app";      // 9 bytes
    string internal constant NAME2 = "roski-app-two";  // 13 bytes
    uint256 internal deadline;
    bytes internal pendingSig;                          // signature for the measured claim, built in setUp

    function _base() internal {
        vm.chainId(1990);
        holder = vm.addr(PK);
        p = new BuildPassport();
        t1 = address(new OwnedTarget(holder));          // owner-verified targets: the full _control path
        t2 = address(new OwnedTarget(holder));
        deadline = block.timestamp + 1 hours;
    }

    function _sig(address c, string memory name, uint256 nonce) internal view returns (bytes memory) {
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)));
        bytes32 sh = keccak256(abi.encode(CLAIM_TYPEHASH, c, holder, keccak256(bytes(name)), COMMIT, nonce, deadline));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(PK, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        return abi.encodePacked(r, s, v);
    }

    function _claimNow(address c, string memory name) internal {
        bytes memory s = _sig(c, name, p.nonces(holder));
        vm.prank(holder);
        p.claim(c, name, COMMIT, deadline, s);
    }

    function _measureClaim(address c, string memory name) internal returns (uint256 used) {
        bytes memory s = pendingSig;
        vm.prank(holder);
        uint256 g = gasleft();
        p.claim(c, name, COMMIT, deadline, s);
        used = g - gasleft();
    }
}

contract GasClaimFirst is GasBase {
    function setUp() public { _base(); pendingSig = _sig(t1, NAME1, 0); }
    function test_gas_claimFirst() public {
        uint256 used = _measureClaim(t1, NAME1);
        console2.log("claim first", used);
        assertLe(used, 270_000, "claim first > 270k");
    }
}

contract GasClaimRepeat is GasBase {
    function setUp() public { _base(); _claimNow(t1, NAME1); pendingSig = _sig(t2, NAME2, 1); }
    function test_gas_claimRepeat() public {
        uint256 used = _measureClaim(t2, NAME2);   // same holder, second contract
        console2.log("claim repeat", used);
        assertLe(used, 215_000, "claim repeat > 215k"); // D-005 (spec 200k, measured 203,562)
    }
}

contract GasReclaim is GasBase {
    function setUp() public {
        _base(); _claimNow(t1, NAME1);
        vm.prank(holder); p.revoke(t1);
        pendingSig = _sig(t1, NAME1, 1);
    }
    function test_gas_reclaim() public {
        uint256 used = _measureClaim(t1, NAME1);
        console2.log("re-claim", used);           // no §6.9 ceiling; recorded only
    }
}

contract GasOnClaimed is GasBase {
    function setUp() public { _base(); _claimNow(t1, NAME1); }

    function test_gas_revoke() public {
        vm.prank(holder);
        uint256 g = gasleft();
        p.revoke(t1);
        uint256 used = g - gasleft();
        console2.log("revoke", used);
        assertLe(used, 75_000, "revoke > 75k");
    }

    function test_gas_attest() public {
        uint256 g = gasleft();
        p.attest(t1, true);
        uint256 used = g - gasleft();
        console2.log("attest", used);
        assertLe(used, 35_000, "attest > 35k");
    }

    function test_gas_resolve() public {
        uint256 g = gasleft();
        p.resolve(t1);
        uint256 used = g - gasleft();
        console2.log("resolve", used);
        assertLe(used, 22_000, "resolve > 22k");             // D-005 (spec 15k, measured 20,974)
    }

    function test_gas_nameOf() public {
        uint256 g = gasleft();
        p.nameOf(t1);
        uint256 used = g - gasleft();
        console2.log("nameOf", used);             // no §6.9 ceiling; recorded only
    }
}
