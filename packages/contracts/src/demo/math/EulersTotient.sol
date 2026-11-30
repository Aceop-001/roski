// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Euler's totient φ(n).
/// @notice Roski team demo contract. φ(n) counts integers in 1..n that are coprime to n.
///         Computed by stripping prime factors: φ(n) = n * Π (1 - 1/p). n is capped at one million.
contract EulersTotient {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 public constant MAX = 1_000_000;

    error Zero();
    error TooLarge();

    /// @notice Euler's totient of n, for 1 <= n <= MAX. φ(1) = 1.
    function totient(uint256 n) external pure returns (uint256 result) {
        if (n == 0) revert Zero();
        if (n > MAX) revert TooLarge();
        result = n;
        uint256 x = n;
        if (x % 2 == 0) {
            result -= result / 2;
            while (x % 2 == 0) x /= 2;
        }
        for (uint256 p = 3; p * p <= x; p += 2) {
            if (x % p == 0) {
                result -= result / p;
                while (x % p == 0) x /= p;
            }
        }
        if (x > 1) result -= result / x;
    }
}
