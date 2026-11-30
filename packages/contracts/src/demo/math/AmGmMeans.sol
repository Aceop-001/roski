// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Arithmetic-mean / geometric-mean comparison.
/// @notice Roski team demo contract. For positive real numbers the arithmetic mean is at least the
///         geometric mean, with equality exactly when every value is equal. `pair` reports both means
///         of two integers in 1e18 fixed point. `holds` checks the exact integer form
///         (x1+...+xk)^k >= k^k * x1*...*xk for 2..6 integers up to 1_000_000.
contract AmGmMeans {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 internal constant WAD = 1e18;
    uint256 public constant PAIR_MAX = 1e18;
    uint256 public constant LIST_MAX = 1_000_000;

    error NonPositive();
    error TooLarge();
    error InvalidLength();

    /// @notice Arithmetic and geometric means of two positive integers, in 1e18 fixed point.
    ///         Geometric mean is floor(sqrt(a*b) * 1e18). Both inputs must be in 1 .. 1e18.
    function pair(uint256 a, uint256 b) external pure returns (uint256 amWad, uint256 gmWad) {
        if (a == 0 || b == 0) revert NonPositive();
        if (a > PAIR_MAX || b > PAIR_MAX) revert TooLarge();
        amWad = (a + b) * WAD / 2;
        gmWad = _isqrt(a * b * (WAD * WAD));
    }

    /// @notice True when the AM-GM inequality holds exactly for these integers.
    ///         Length must be 2..6 and each value must be in 1 .. 1_000_000, which keeps every power inside uint256.
    function holds(uint256[] calldata xs) external pure returns (bool) {
        uint256 n = xs.length;
        if (n < 2 || n > 6) revert InvalidLength();
        uint256 sum;
        uint256 prod = 1;
        for (uint256 i; i < n; ++i) {
            uint256 x = xs[i];
            if (x == 0) revert NonPositive();
            if (x > LIST_MAX) revert TooLarge();
            sum += x;
            prod *= x;
        }
        return _pow(sum, n) >= _pow(n, n) * prod;
    }

    /// @notice floor of the geometric mean, under the same bounds as `holds`.
    function geometricFloor(uint256[] calldata xs) external pure returns (uint256) {
        uint256 n = xs.length;
        if (n < 2 || n > 6) revert InvalidLength();
        uint256 prod = 1;
        for (uint256 i; i < n; ++i) {
            uint256 x = xs[i];
            if (x == 0) revert NonPositive();
            if (x > LIST_MAX) revert TooLarge();
            prod *= x;
        }
        return _nthRoot(prod, n);
    }

    function _pow(uint256 b, uint256 e) private pure returns (uint256 r) {
        r = 1;
        while (e != 0) {
            if ((e & 1) == 1) r *= b;
            e >>= 1;
            if (e != 0) b *= b;
        }
    }

    function _nthRoot(uint256 a, uint256 n) private pure returns (uint256 x) {
        if (a == 0 || n <= 1) return a;
        // One bit above log2(a)/n, so Newton starts at or above the root and decreases.
        uint256 bits = _log2(a) / n + 1;
        x = bits >= 256 ? a : uint256(1) << bits;
        if (x > a) x = a;
        if (x == 0) x = 1;
        while (true) {
            uint256 p = _pow(x, n - 1);
            uint256 next = ((n - 1) * x + a / p) / n;
            if (next >= x) break;
            x = next;
        }
        while (x > 0 && _pow(x, n) > a) --x;
        return x;
    }

    function _log2(uint256 n) private pure returns (uint256 r) {
        for (uint256 s = 128; s != 0; s >>= 1) {
            if (n >> s != 0) {
                n >>= s;
                r += s;
            }
        }
    }

    function _isqrt(uint256 n) private pure returns (uint256 x) {
        if (n < 2) return n;
        x = n;
        uint256 y = (n >> 1) + (n & 1);
        while (y < x) {
            x = y;
            y = (x + n / x) >> 1;
        }
    }
}
