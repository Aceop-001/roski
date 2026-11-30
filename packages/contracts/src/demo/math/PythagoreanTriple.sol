// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Pythagorean triples from Euclid's formula.
/// @notice Roski team demo contract. For integers m > n >= 1, Euclid's formula
///         a = m^2 - n^2, b = 2mn, c = m^2 + n^2 yields a primitive triple when m and n are
///         coprime and not both odd, and a (possibly scaled) triple otherwise. In every case a^2 + b^2 = c^2.
contract PythagoreanTriple {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    /// @notice m must be strictly below this so m^2 + n^2 fits in uint256.
    uint256 public constant MAX_M = 1 << 127;

    error BadParameters();
    error TooLarge();

    /// @notice The triple (m^2 - n^2, 2mn, m^2 + n^2).
    /// @param m larger parameter, 1 < m < 2^127 and m > n.
    /// @param n smaller parameter, at least 1.
    function generate(uint256 m, uint256 n) external pure returns (uint256 a, uint256 b, uint256 c) {
        if (n == 0 || m <= n) revert BadParameters();
        if (m >= MAX_M) revert TooLarge();
        uint256 m2 = m * m;
        uint256 n2 = n * n;
        a = m2 - n2;
        b = 2 * m * n;
        c = m2 + n2;
    }
}
