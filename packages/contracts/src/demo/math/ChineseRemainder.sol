// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Chinese remainder theorem for two moduli.
/// @notice Roski team demo contract. Solves x ≡ a (mod m) and x ≡ b (mod n) for any positive moduli.
///         A solution exists exactly when a ≡ b (mod gcd(m, n)). The returned modulus is lcm(m, n),
///         and x is the unique representative in `0 .. lcm-1`.
contract ChineseRemainder {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    error ZeroModulus();
    error Inconsistent();
    error Overflow();

    /// @notice Unique solution of the two-congruence system.
    /// @param a residue modulo m.
    /// @param m first modulus, must be non-zero.
    /// @param b residue modulo n.
    /// @param n second modulus, must be non-zero.
    /// @return x representative in `0 .. modulus-1`.
    /// @return modulus lcm(m, n).
    function solve(uint256 a, uint256 m, uint256 b, uint256 n) external pure returns (uint256 x, uint256 modulus) {
        if (m == 0 || n == 0) revert ZeroModulus();
        a %= m;
        b %= n;
        uint256 g = _gcd(m, n);
        if (a % g != b % g) revert Inconsistent();
        uint256 n1 = n / g;
        // n divides m, so x ≡ a (mod m) already satisfies the second congruence.
        if (n1 == 0) return (a, m);
        uint256 m1 = m / g;
        uint256 diff = (b + n - (a % n)) % n;
        uint256 k = mulmod(diff / g, _inv(m1 % n1, n1), n1);
        if (k != 0 && m > type(uint256).max / k) revert Overflow();
        uint256 mk = m * k;
        if (a > type(uint256).max - mk) revert Overflow();
        x = a + mk;
        if (m1 != 0 && n > type(uint256).max / m1) revert Overflow();
        modulus = m1 * n;
    }

    function _gcd(uint256 a, uint256 b) private pure returns (uint256) {
        while (b != 0) (a, b) = (b, a % b);
        return a;
    }

    /// @dev Inverse of `a` modulo `m` for coprime arguments. Modulus 1 has inverse 0.
    function _inv(uint256 a, uint256 m) private pure returns (uint256) {
        if (m == 1) return 0;
        uint256 oldR = a % m;
        uint256 r = m;
        uint256 oldS = 1;
        uint256 s = 0;
        while (r != 0) {
            uint256 q = oldR / r;
            (oldR, r) = (r, oldR - q * r);
            uint256 qs = mulmod(q, s, m);
            uint256 next = oldS >= qs ? oldS - qs : m - (qs - oldS);
            (oldS, s) = (s, next);
        }
        if (oldR != 1) revert Inconsistent();
        return oldS % m;
    }
}
