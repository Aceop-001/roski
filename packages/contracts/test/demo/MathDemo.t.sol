// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {FermatsLittleTheorem} from "../../src/demo/math/FermatsLittleTheorem.sol";
import {WilsonsTheorem} from "../../src/demo/math/WilsonsTheorem.sol";
import {EulersTotient} from "../../src/demo/math/EulersTotient.sol";
import {ChineseRemainder} from "../../src/demo/math/ChineseRemainder.sol";
import {PythagoreanTriple} from "../../src/demo/math/PythagoreanTriple.sol";
import {LagrangeFourSquare} from "../../src/demo/math/LagrangeFourSquare.sol";
import {BezoutCoefficients} from "../../src/demo/math/BezoutCoefficients.sol";
import {PicksTheorem} from "../../src/demo/math/PicksTheorem.sol";
import {GoldbachPair} from "../../src/demo/math/GoldbachPair.sol";
import {AmGmMeans} from "../../src/demo/math/AmGmMeans.sol";

contract MathDemoTest is Test {
    address constant DEPLOYER = address(0xA11CE);
    FermatsLittleTheorem fermat;
    WilsonsTheorem wilson;
    EulersTotient totient;
    ChineseRemainder crt;
    PythagoreanTriple pyth;
    LagrangeFourSquare lagrange;
    BezoutCoefficients bezout;
    PicksTheorem pick;
    GoldbachPair goldbach;
    AmGmMeans amgm;

    function setUp() public {
        vm.startPrank(DEPLOYER);
        fermat = new FermatsLittleTheorem();
        wilson = new WilsonsTheorem();
        totient = new EulersTotient();
        crt = new ChineseRemainder();
        pyth = new PythagoreanTriple();
        lagrange = new LagrangeFourSquare();
        bezout = new BezoutCoefficients();
        pick = new PicksTheorem();
        goldbach = new GoldbachPair();
        amgm = new AmGmMeans();
        vm.stopPrank();
    }

    function test_math_ownerIsDeployer() public view {
        assertEq(fermat.owner(), DEPLOYER);
        assertEq(wilson.owner(), DEPLOYER);
        assertEq(totient.owner(), DEPLOYER);
        assertEq(crt.owner(), DEPLOYER);
        assertEq(pyth.owner(), DEPLOYER);
        assertEq(lagrange.owner(), DEPLOYER);
        assertEq(bezout.owner(), DEPLOYER);
        assertEq(pick.owner(), DEPLOYER);
        assertEq(goldbach.owner(), DEPLOYER);
        assertEq(amgm.owner(), DEPLOYER);
    }

    function test_fermat_known() public view {
        assertEq(fermat.residue(2, 11), 1);
        assertEq(fermat.residue(2, 9), 4);
        assertTrue(fermat.holds(3, 7));
        assertFalse(fermat.holds(2, 9));
        assertTrue(fermat.holds(2, 341)); // 341 is a known base-2 pseudoprime, not a prime
    }

    function test_fermat_reverts() public {
        vm.expectRevert(FermatsLittleTheorem.ModulusTooSmall.selector);
        fermat.residue(2, 1);
        vm.expectRevert(FermatsLittleTheorem.NotCoprime.selector);
        fermat.residue(10, 5);
    }

    function testFuzz_fermat_matches_binary_reference(uint256 a, uint256 p) public view {
        p = bound(p, 2, 5000);
        a = bound(a, 1, p - 1);
        uint256 got = fermat.residue(a, p);
        assertEq(got, _powRef(a, p - 1, p));
        if (_trialPrime(p)) assertEq(got, 1);
    }

    function test_wilson_known_values() public view {
        assertTrue(wilson.isPrime(2));
        assertTrue(wilson.isPrime(97));
        assertFalse(wilson.isPrime(4));
        assertFalse(wilson.isPrime(9));
        assertFalse(wilson.isPrime(25));
        assertFalse(wilson.isPrime(91));
        assertEq(wilson.factorialMod(11), 10);
        assertTrue(wilson.isPrime(4093)); // prime just under the cap
        assertFalse(wilson.isPrime(4096));
    }

    function test_wilson_reverts() public {
        vm.expectRevert(WilsonsTheorem.OutOfRange.selector);
        wilson.isPrime(1);
        vm.expectRevert(WilsonsTheorem.OutOfRange.selector);
        wilson.isPrime(4097);
    }

    function testFuzz_wilson_matches_trial(uint256 n) public view {
        n = bound(n, 2, 1500);
        assertEq(wilson.isPrime(n), _trialPrime(n));
    }

    function test_totient_known() public view {
        assertEq(totient.totient(1), 1);
        assertEq(totient.totient(2), 1);
        assertEq(totient.totient(9), 6);
        assertEq(totient.totient(10), 4);
        assertEq(totient.totient(12), 4);
        assertEq(totient.totient(13), 12);
        assertEq(totient.totient(100), 40);
        assertEq(totient.totient(1_000_000), 400_000);
    }

    function test_totient_reverts() public {
        vm.expectRevert(EulersTotient.Zero.selector);
        totient.totient(0);
        vm.expectRevert(EulersTotient.TooLarge.selector);
        totient.totient(1_000_001);
    }

    function testFuzz_totient_matches_coprime_count(uint256 n) public view {
        n = bound(n, 1, 300);
        assertEq(totient.totient(n), _phiRef(n));
        uint256 sum;
        for (uint256 d = 1; d <= n; ++d) if (n % d == 0) sum += totient.totient(d);
        assertEq(sum, n);
    }

    function test_crt_known() public view {
        (uint256 x, uint256 m) = crt.solve(2, 3, 3, 5);
        assertEq(x, 8);
        assertEq(m, 15);
        (x, m) = crt.solve(1, 4, 1, 6);
        assertEq(x, 1);
        assertEq(m, 12);
        (x, m) = crt.solve(0, 1, 0, 1);
        assertEq(x, 0);
        assertEq(m, 1);
    }

    function test_crt_reverts() public {
        vm.expectRevert(ChineseRemainder.ZeroModulus.selector);
        crt.solve(1, 0, 1, 5);
        vm.expectRevert(ChineseRemainder.Inconsistent.selector);
        crt.solve(1, 4, 2, 6);
        vm.expectRevert(ChineseRemainder.Overflow.selector);
        crt.solve(0, uint256(1) << 200, 0, (uint256(1) << 200) + 1);
    }

    function testFuzz_crt_matches_reference(uint256 a, uint256 m, uint256 b, uint256 n) public {
        m = bound(m, 1, 200);
        n = bound(n, 1, 200);
        a = bound(a, 0, m - 1);
        b = bound(b, 0, n - 1);
        uint256 g = _gcd(m, n);
        if (a % g != b % g) {
            vm.expectRevert(ChineseRemainder.Inconsistent.selector);
            crt.solve(a, m, b, n);
            return;
        }
        (uint256 x, uint256 mod_) = crt.solve(a, m, b, n);
        (uint256 rx, uint256 rm) = _crtRef(a, m, b, n);
        assertEq(x, rx);
        assertEq(mod_, rm);
        assertEq(x % m, a % m);
        assertEq(x % n, b % n);
    }

    function test_pythagorean_known() public view {
        (uint256 a, uint256 b, uint256 c) = pyth.generate(2, 1);
        assertEq(a, 3);
        assertEq(b, 4);
        assertEq(c, 5);
        (a, b, c) = pyth.generate(3, 2);
        assertEq(a, 5);
        assertEq(b, 12);
        assertEq(c, 13);
    }

    function test_pythagorean_reverts() public {
        vm.expectRevert(PythagoreanTriple.BadParameters.selector);
        pyth.generate(2, 2);
        vm.expectRevert(PythagoreanTriple.BadParameters.selector);
        pyth.generate(5, 0);
        vm.expectRevert(PythagoreanTriple.TooLarge.selector);
        pyth.generate(uint256(1) << 127, 1);
    }

    function testFuzz_pythagorean_identity(uint256 m, uint256 n) public view {
        m = bound(m, 2, 1_000_000);
        n = bound(n, 1, m - 1);
        (uint256 a, uint256 b, uint256 c) = pyth.generate(m, n);
        assertEq(a, m * m - n * n);
        assertEq(b, 2 * m * n);
        assertEq(c, m * m + n * n);
        assertEq(a * a + b * b, c * c);
    }

    function test_lagrange_known() public view {
        _assertSquares(0, 0, 0, 0, 0);
        _assertSquares(1, 1, 0, 0, 0);
        _assertSquares(2, 1, 1, 0, 0);
        _assertSquares(3, 1, 1, 1, 0);
        _assertSquares(4, 2, 0, 0, 0);
        _assertSquares(7, 2, 1, 1, 1);
        _assertSquares(15, 3, 2, 1, 1);
        _assertSquares(30, 5, 2, 1, 0);
    }

    function test_lagrange_million() public view {
        (uint256 a, uint256 b, uint256 c, uint256 d) = lagrange.represent(1_000_000);
        assertEq(a * a + b * b + c * c + d * d, 1_000_000);
        assertGe(a, b);
        assertGe(b, c);
        assertGe(c, d);
    }

    function test_lagrange_reverts() public {
        vm.expectRevert(LagrangeFourSquare.TooLarge.selector);
        lagrange.represent(1_000_001);
    }

    function testFuzz_lagrange_matches_brute(uint256 n) public view {
        n = bound(n, 0, 400);
        (uint256 a, uint256 b, uint256 c, uint256 d) = lagrange.represent(n);
        (uint256 ra, uint256 rb, uint256 rc, uint256 rd) = _bruteFour(n);
        assertEq(a * a + b * b + c * c + d * d, n);
        assertEq(ra * ra + rb * rb + rc * rc + rd * rd, n);
        assertEq(a * a + b * b + c * c + d * d, ra * ra + rb * rb + rc * rc + rd * rd);
        assertEq(_needsFour(n), _nonzero(a, b, c, d) == 4);
    }

    function test_bezout_known() public view {
        (int256 x, int256 y, int256 g) = bezout.coefficients(240, 46);
        assertEq(x, -9);
        assertEq(y, 47);
        assertEq(g, 2);
        (x, y, g) = bezout.coefficients(-240, 46);
        assertEq(x, 9);
        assertEq(y, 47);
        assertEq(g, 2);
        (x, y, g) = bezout.coefficients(0, 5);
        assertEq(x, 0);
        assertEq(y, 1);
        assertEq(g, 5);
        (x, y) = bezout.solve(240, 46, 4);
        assertEq(x, -18);
        assertEq(y, 94);
        (x, y) = bezout.solve(0, 0, 0);
        assertEq(x, 0);
        assertEq(y, 0);
    }

    function test_bezout_reverts() public {
        vm.expectRevert(BezoutCoefficients.NoSolution.selector);
        bezout.solve(240, 46, 3);
        vm.expectRevert(BezoutCoefficients.NoSolution.selector);
        bezout.solve(0, 0, 1);
        vm.expectRevert(BezoutCoefficients.OutOfRange.selector);
        bezout.coefficients((int256(1) << 120) + 1, 1);
    }

    function testFuzz_bezout_identity(int256 a, int256 b) public view {
        int256 lim = int256(1) << 40;
        a = int256(bound(a, -lim, lim));
        b = int256(bound(b, -lim, lim));
        (int256 x, int256 y, int256 g) = bezout.coefficients(a, b);
        assertEq(a * x + b * y, g);
        if (a == 0 && b == 0) {
            assertEq(g, 0);
        } else {
            assertGt(g, 0);
            assertEq(a % g, 0);
            assertEq(b % g, 0);
            assertEq(g, int256(_gcd(_uabs(a), _uabs(b))));
        }
    }

    function test_pick_known() public view {
        assertEq(pick.areaTwice(0, 4), 2);
        assertEq(pick.areaWad(0, 4), 1e18);
        assertEq(pick.areaTwice(0, 3), 1);
        assertEq(pick.areaWad(0, 3), 5e17);
        assertEq(pick.areaTwice(1, 4), 4);
        assertEq(pick.areaWad(1, 4), 2e18);
    }

    function test_pick_reverts() public {
        vm.expectRevert(PicksTheorem.NotAPolygon.selector);
        pick.areaTwice(5, 2);
        vm.expectRevert(PicksTheorem.TooLarge.selector);
        pick.areaWad(1e36 + 1, 3);
    }

    function testFuzz_pick_matches_formula(uint256 interior, uint256 boundary) public view {
        interior = bound(interior, 0, 10_000);
        boundary = bound(boundary, 3, 10_000);
        assertEq(pick.areaTwice(interior, boundary), 2 * interior + boundary - 2);
        assertEq(pick.areaWad(interior, boundary), (2 * interior + boundary - 2) * 5e17);
    }

    function test_goldbach_known() public view {
        _assertPair(4, 2, 2);
        _assertPair(6, 3, 3);
        _assertPair(8, 3, 5);
        _assertPair(10, 3, 7);
        _assertPair(100, 3, 97);
        _assertPair(1_000_000, 17, 999983);
    }

    function test_goldbach_reverts() public {
        vm.expectRevert(GoldbachPair.NotEvenInRange.selector);
        goldbach.pair(3);
        vm.expectRevert(GoldbachPair.NotEvenInRange.selector);
        goldbach.pair(2);
        vm.expectRevert(GoldbachPair.NotEvenInRange.selector);
        goldbach.pair(1_000_002);
    }

    function testFuzz_goldbach_matches_trial(uint256 n) public view {
        n = bound(n, 4, 20_000);
        n -= n % 2;
        (uint256 p, uint256 q) = goldbach.pair(n);
        (uint256 rp, uint256 rq) = _goldbachRef(n);
        assertEq(p, rp);
        assertEq(q, rq);
        assertEq(p + q, n);
        assertLe(p, q);
    }

    function test_amgm_known() public view {
        (uint256 am, uint256 gm) = amgm.pair(1, 1);
        assertEq(am, 1e18);
        assertEq(gm, 1e18);
        (am, gm) = amgm.pair(1, 2);
        assertEq(am, 1_500_000_000_000_000_000);
        assertEq(gm, 1_414_213_562_373_095_048);
        uint256[] memory xs = new uint256[](3);
        xs[0] = 8;
        xs[1] = 1;
        xs[2] = 1;
        assertEq(amgm.geometricFloor(xs), 2);
        assertTrue(amgm.holds(xs));
        uint256[] memory eq = new uint256[](4);
        eq[0] = 5;
        eq[1] = 5;
        eq[2] = 5;
        eq[3] = 5;
        assertEq(amgm.geometricFloor(eq), 5);
        assertTrue(amgm.holds(eq));
    }

    function test_amgm_reverts() public {
        vm.expectRevert(AmGmMeans.NonPositive.selector);
        amgm.pair(0, 1);
        vm.expectRevert(AmGmMeans.TooLarge.selector);
        amgm.pair(1e18 + 1, 1);
        uint256[] memory xs = new uint256[](1);
        xs[0] = 2;
        vm.expectRevert(AmGmMeans.InvalidLength.selector);
        amgm.holds(xs);
        xs = new uint256[](2);
        xs[0] = 0;
        xs[1] = 1;
        vm.expectRevert(AmGmMeans.NonPositive.selector);
        amgm.holds(xs);
        xs[0] = 1_000_001;
        xs[1] = 1;
        vm.expectRevert(AmGmMeans.TooLarge.selector);
        amgm.holds(xs);
    }

    function testFuzz_amgm_pair_against_isqrt(uint128 a, uint128 b) public view {
        uint256 aa = bound(a, 1, 1e18);
        uint256 bb = bound(b, 1, 1e18);
        (uint256 am, uint256 gm) = amgm.pair(aa, bb);
        assertEq(am, (aa + bb) * 1e18 / 2);
        uint256 root = _isqrtRef(aa * bb * (1e18 * 1e18));
        assertEq(gm, root);
        assertGe(am, gm);
        assertLe(gm * gm, aa * bb * (1e18 * 1e18));
    }

    function testFuzz_amgm_holds_against_powers(uint256 x, uint256 y, uint256 z) public view {
        x = bound(x, 1, 100);
        y = bound(y, 1, 100);
        z = bound(z, 1, 100);
        uint256[] memory xs = new uint256[](3);
        xs[0] = x;
        xs[1] = y;
        xs[2] = z;
        uint256 sum = x + y + z;
        uint256 prod = x * y * z;
        bool ref = sum * sum * sum >= 27 * prod;
        assertEq(amgm.holds(xs), ref);
        uint256 g = amgm.geometricFloor(xs);
        assertLe(g * g * g, prod);
        assertGt((g + 1) * (g + 1) * (g + 1), prod);
    }

    function _assertSquares(uint256 n, uint256 a, uint256 b, uint256 c, uint256 d) private view {
        (uint256 ga, uint256 gb, uint256 gc, uint256 gd) = lagrange.represent(n);
        assertEq(ga, a);
        assertEq(gb, b);
        assertEq(gc, c);
        assertEq(gd, d);
    }

    function _assertPair(uint256 n, uint256 p, uint256 q) private view {
        (uint256 gp, uint256 gq) = goldbach.pair(n);
        assertEq(gp, p);
        assertEq(gq, q);
    }

    function _powRef(uint256 b, uint256 e, uint256 m) private pure returns (uint256 r) {
        r = 1 % m;
        for (uint256 i; i < e; ++i) r = mulmod(r, b % m, m);
    }

    function _trialPrime(uint256 n) private pure returns (bool) {
        if (n < 2) return false;
        for (uint256 d = 2; d * d <= n; ++d) if (n % d == 0) return false;
        return true;
    }

    function _phiRef(uint256 n) private pure returns (uint256 c) {
        for (uint256 i = 1; i <= n; ++i) if (_gcd(i, n) == 1) ++c;
    }

    function _gcd(uint256 a, uint256 b) private pure returns (uint256) {
        while (b != 0) (a, b) = (b, a % b);
        return a;
    }

    function _crtRef(uint256 a, uint256 m, uint256 b, uint256 n) private pure returns (uint256 x, uint256 mod_) {
        uint256 g = _gcd(m, n);
        mod_ = m / g * n;
        for (x = 0; x < mod_; ++x) {
            if (x % m == a % m && x % n == b % n) return (x, mod_);
        }
        revert("reference missed");
    }

    function _bruteFour(uint256 n) private pure returns (uint256, uint256, uint256, uint256) {
        uint256 lim = _isqrtRef(n);
        for (uint256 a = lim + 1; a > 0;) {
            --a;
            for (uint256 b = a + 1; b > 0;) {
                --b;
                if (a * a + b * b > n) continue;
                for (uint256 c = b + 1; c > 0;) {
                    --c;
                    uint256 used = a * a + b * b + c * c;
                    if (used > n) continue;
                    uint256 d2 = n - used;
                    uint256 d = _isqrtRef(d2);
                    if (d <= c && d * d == d2) return (a, b, c, d);
                }
            }
        }
        revert("brute missed");
    }

    function _needsFour(uint256 n) private pure returns (bool) {
        if (n == 0) return false;
        while (n % 4 == 0) n /= 4;
        return n % 8 == 7;
    }

    function _nonzero(uint256 a, uint256 b, uint256 c, uint256 d) private pure returns (uint256 z) {
        if (a != 0) ++z;
        if (b != 0) ++z;
        if (c != 0) ++z;
        if (d != 0) ++z;
    }

    function _uabs(int256 v) private pure returns (uint256) {
        return uint256(v < 0 ? -v : v);
    }

    function _goldbachRef(uint256 n) private pure returns (uint256, uint256) {
        if (n == 4) return (2, 2);
        for (uint256 p = 3; p <= n / 2; p += 2) {
            if (_trialPrime(p) && _trialPrime(n - p)) return (p, n - p);
        }
        revert("goldbach ref missed");
    }

    function _isqrtRef(uint256 n) private pure returns (uint256 lo) {
        uint256 hi = n;
        if (hi > type(uint128).max) hi = type(uint128).max;
        while (lo < hi) {
            uint256 mid = (lo + hi + 1) >> 1;
            if (mid != 0 && mid > n / mid) hi = mid - 1;
            else lo = mid;
        }
    }
}
