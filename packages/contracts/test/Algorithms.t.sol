// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {EuclidGCD} from "../src/algorithms/EuclidGCD.sol";
import {NewtonSqrt} from "../src/algorithms/NewtonSqrt.sol";
import {ModExp} from "../src/algorithms/ModExp.sol";
import {MillerRabin} from "../src/algorithms/MillerRabin.sol";
import {FibonacciDoubling} from "../src/algorithms/FibonacciDoubling.sol";
import {BinomialCoefficient} from "../src/algorithms/BinomialCoefficient.sol";
import {ModularInverse} from "../src/algorithms/ModularInverse.sol";
import {CollatzSteps} from "../src/algorithms/CollatzSteps.sol";
import {CatalanNumbers} from "../src/algorithms/CatalanNumbers.sol";
import {IntegerLog2} from "../src/algorithms/IntegerLog2.sol";

contract AlgorithmsTest is Test {
    EuclidGCD g; NewtonSqrt sq; ModExp me; MillerRabin mr; FibonacciDoubling fb;
    BinomialCoefficient bc; ModularInverse mi; CollatzSteps cz; CatalanNumbers ct; IntegerLog2 lg;
    address constant DEPLOYER = address(0xA11CE);

    function setUp() public {
        vm.startPrank(DEPLOYER);
        g = new EuclidGCD(); sq = new NewtonSqrt(); me = new ModExp(); mr = new MillerRabin(); fb = new FibonacciDoubling();
        bc = new BinomialCoefficient(); mi = new ModularInverse(); cz = new CollatzSteps(); ct = new CatalanNumbers(); lg = new IntegerLog2();
        vm.stopPrank();
    }

    function test_ownerIsDeployer() public view {
        address[10] memory all = [address(g), address(sq), address(me), address(mr), address(fb), address(bc), address(mi), address(cz), address(ct), address(lg)];
        for (uint256 i; i < 10; i++) {
            (bool ok, bytes memory out) = all[i].staticcall(abi.encodeWithSignature("owner()"));
            assertTrue(ok); assertEq(abi.decode(out, (address)), DEPLOYER);
        }
    }

    // ── Euclid ──
    function test_gcd_known() public view {
        assertEq(g.gcd(48, 18), 6); assertEq(g.gcd(0, 7), 7); assertEq(g.gcd(7, 0), 7); assertEq(g.gcd(0, 0), 0);
        assertEq(g.lcm(4, 6), 12); assertEq(g.lcm(0, 5), 0);
    }
    function testFuzz_gcd_divides_and_lcm_product(uint128 a, uint128 b) public view {
        vm.assume(a != 0 && b != 0);
        uint256 d = g.gcd(a, b);
        assertEq(a % d, 0); assertEq(b % d, 0);
        assertEq(g.gcd(a / d, b / d), 1);                       // nothing larger divides both
        assertEq(d * g.lcm(a, b), uint256(a) * b);
    }

    // ── Newton sqrt ──
    function test_isqrt_known() public view {
        assertEq(sq.isqrt(0), 0); assertEq(sq.isqrt(1), 1); assertEq(sq.isqrt(15), 3); assertEq(sq.isqrt(16), 4);
        assertEq(sq.isqrt(type(uint256).max), type(uint128).max);
    }
    function testFuzz_isqrt_bounds(uint256 n) public view {
        uint256 r = sq.isqrt(n);
        assertLe(r * r, n);
        assertLt(n / (r + 1), r + 1);                           // (r+1)^2 > n, without overflow
    }

    // ── ModExp vs the EVM modexp precompile (0x05) ──
    function test_modexp_known() public view {
        assertEq(me.modexp(4, 13, 497), 445); assertEq(me.modexp(5, 0, 1), 0); assertEq(me.modexp(0, 0, 7), 1);
    }
    function test_modexp_zeroModulus() public { vm.expectRevert(ModExp.ZeroModulus.selector); me.modexp(2, 3, 0); }
    function testFuzz_modexp_matches_precompile(uint256 b, uint256 e, uint256 m) public view {
        vm.assume(m != 0);
        (bool ok, bytes memory out) = address(5).staticcall(abi.encodePacked(uint256(32), uint256(32), uint256(32), b, e, m));
        assertTrue(ok);
        assertEq(me.modexp(b, e, m), abi.decode(out, (uint256)));
    }

    // ── Miller–Rabin vs trial division, and known hard cases ──
    function _trial(uint64 n) internal pure returns (bool) {
        if (n < 2) return false;
        for (uint64 d = 2; d * d <= n; d++) if (n % d == 0) return false;
        return true;
    }
    function test_isPrime_known() public view {
        assertTrue(mr.isPrime(2)); assertTrue(mr.isPrime(97)); assertFalse(mr.isPrime(1)); assertFalse(mr.isPrime(91));
        assertFalse(mr.isPrime(561));                           // Carmichael number
        assertFalse(mr.isPrime(3215031751));                    // strong pseudoprime to bases 2, 3, 5, 7
        assertTrue(mr.isPrime(2305843009213693951));            // 2^61 - 1
        assertTrue(mr.isPrime(18446744073709551557));           // largest prime below 2^64
        assertFalse(mr.isPrime(type(uint64).max));
    }
    function testFuzz_isPrime_matches_trial(uint64 n) public view {
        n = uint64(bound(n, 0, 2_000_000));
        assertEq(mr.isPrime(n), _trial(n));
    }

    // ── Fibonacci ──
    function test_fib_known() public view {
        uint256[11] memory f = [uint256(0), 1, 1, 2, 3, 5, 8, 13, 21, 34, 55];
        for (uint256 i; i < 11; i++) assertEq(fb.fib(i), f[i]);
        assertEq(fb.fib(93), 12200160415121876738);
    }
    function testFuzz_fib_recurrence(uint256 n) public view {
        n = bound(n, 2, 370);
        assertEq(fb.fib(n), fb.fib(n - 1) + fb.fib(n - 2));
    }
    function test_fib_tooLarge() public { vm.expectRevert(FibonacciDoubling.TooLarge.selector); fb.fib(371); }

    // ── Binomial ──
    function test_choose_known() public view {
        assertEq(bc.choose(5, 2), 10); assertEq(bc.choose(10, 0), 1); assertEq(bc.choose(3, 5), 0); assertEq(bc.choose(52, 5), 2598960);
    }
    function testFuzz_choose_pascal_and_symmetry(uint256 n, uint256 k) public view {
        n = bound(n, 1, 120); k = bound(k, 1, n);
        assertEq(bc.choose(n, k), bc.choose(n - 1, k - 1) + bc.choose(n - 1, k));
        assertEq(bc.choose(n, k), bc.choose(n, n - k));
    }

    // ── Modular inverse ──
    function test_inverse_known() public view { assertEq(mi.inverse(3, 11), 4); assertEq(mi.inverse(10, 17), 12); }
    function test_inverse_none() public { vm.expectRevert(ModularInverse.NoInverse.selector); mi.inverse(6, 9); }
    function testFuzz_inverse(uint256 a, uint256 m) public {
        m = bound(m, 2, type(uint256).max);
        if (g.gcd(a % m, m) != 1) { vm.expectRevert(ModularInverse.NoInverse.selector); mi.inverse(a, m); return; }
        uint256 x = mi.inverse(a, m);
        assertLt(x, m);
        assertEq(mulmod(a % m, x, m), 1);
    }

    // ── Collatz ──
    function test_collatz_known() public view { assertEq(cz.steps(1), 0); assertEq(cz.steps(6), 8); assertEq(cz.steps(27), 111); }
    function test_collatz_zero() public { vm.expectRevert(CollatzSteps.Zero.selector); cz.steps(0); }
    function testFuzz_collatz_step(uint256 n) public view {
        n = bound(n, 2, 1_000_000);
        uint256 next = n % 2 == 0 ? n / 2 : 3 * n + 1;
        assertEq(cz.steps(n), cz.steps(next) + 1);
    }

    // ── Catalan ──
    function test_catalan_known() public view {
        uint256[8] memory c = [uint256(1), 1, 2, 5, 14, 42, 132, 429];
        for (uint256 i; i < 8; i++) assertEq(ct.catalan(i), c[i]);
    }
    function testFuzz_catalan_vs_binomial(uint256 n) public view {
        n = bound(n, 0, 60);
        assertEq(ct.catalan(n), bc.choose(2 * n, n) / (n + 1));
    }

    // ── log2 ──
    function test_log2_known() public view { assertEq(lg.log2(1), 0); assertEq(lg.log2(1024), 10); assertEq(lg.log2(type(uint256).max), 255); }
    function test_log2_zero() public { vm.expectRevert(IntegerLog2.Zero.selector); lg.log2(0); }
    function testFuzz_log2_bounds(uint256 x) public view {
        vm.assume(x != 0);
        uint256 r = lg.log2(x);
        assertGe(x, uint256(1) << r);
        if (r < 255) assertLt(x, uint256(1) << (r + 1));
    }
}
