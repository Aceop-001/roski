// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title A Goldbach partition of an even integer.
/// @notice Roski team demo contract. For every even n with 4 <= n <= 1_000_000, returns primes p <= q
///         such that p + q = n. The pair with the smallest p is chosen. Goldbach's conjecture is verified
///         throughout this range, so a pair is always found; `NoPair` is a defensive stop.
contract GoldbachPair {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 public constant MAX = 1_000_000;

    error NotEvenInRange();
    error NoPair();

    /// @notice Smallest-prime Goldbach pair of an even n in 4 .. MAX.
    function pair(uint256 n) external pure returns (uint256 p, uint256 q) {
        if (n < 4 || n > MAX || (n % 2) != 0) revert NotEvenInRange();
        if (n == 4) return (2, 2);
        uint256 half = n / 2;
        for (uint256 a = 3; a <= half; a += 2) {
            if (_prime(a) && _prime(n - a)) return (a, n - a);
        }
        revert NoPair();
    }

    function _prime(uint256 x) private pure returns (bool) {
        if (x < 2) return false;
        if (x % 2 == 0) return x == 2;
        for (uint256 d = 3; d * d <= x; d += 2) {
            if (x % d == 0) return false;
        }
        return true;
    }
}
