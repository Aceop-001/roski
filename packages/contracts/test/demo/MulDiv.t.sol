// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {MulDiv} from "../../src/demo/MulDiv.sol";

/// External wrapper so reverts surface as call failures.
contract MulDivHarness {
    function mulDiv(uint256 x, uint256 y, uint256 d) external pure returns (uint256) { return MulDiv.mulDiv(x, y, d); }
    function isqrt(uint256 n) external pure returns (uint256) { return MulDiv.isqrt(n); }
}

/// Direct tests for the shared helper the physics demos rely on.
contract MulDivTest is Test {
    MulDivHarness h = new MulDivHarness();

    function test_known() public view {
        assertEq(h.mulDiv(6, 7, 3), 14);
        assertEq(h.mulDiv(type(uint256).max, type(uint256).max, type(uint256).max), type(uint256).max);   // 512-bit product
        assertEq(h.mulDiv(1e18, 3e18, 1e18), 3e18);
        assertEq(h.isqrt(0), 0); assertEq(h.isqrt(2), 1); assertEq(h.isqrt(type(uint256).max), type(uint128).max);
    }

    function test_reverts() public {
        vm.expectRevert(MulDiv.ZeroDivisor.selector); h.mulDiv(1, 1, 0);
        vm.expectRevert(MulDiv.Overflow.selector); h.mulDiv(type(uint256).max, 2, 1);
    }

    /// floor(x*y/d) exactly: r*d + (x*y mod d) equals the low word of x*y, and the result fits (high word < d).
    function testFuzz_exact(uint256 x, uint256 y, uint256 d) public view {
        vm.assume(d != 0);
        uint256 lo; uint256 hi;
        unchecked { lo = x * y; uint256 mm = mulmod(x, y, type(uint256).max); hi = mm - lo - (mm < lo ? 1 : 0); }
        (bool ok, bytes memory out) = address(h).staticcall(abi.encodeCall(MulDivHarness.mulDiv, (x, y, d)));
        if (hi >= d) { assertFalse(ok); return; }
        assertTrue(ok);
        uint256 r = abi.decode(out, (uint256));
        unchecked { assertEq(r * d + mulmod(x, y, d), lo); }
    }

    function testFuzz_matchesPlainMath(uint128 x, uint128 y, uint256 d) public view {
        vm.assume(d != 0);
        assertEq(h.mulDiv(x, y, d), uint256(x) * y / d);
    }

    function testFuzz_isqrt(uint256 n) public view {
        uint256 r = h.isqrt(n);
        assertLe(r * r, n);
        assertLt(n / (r + 1), r + 1);
    }
}
