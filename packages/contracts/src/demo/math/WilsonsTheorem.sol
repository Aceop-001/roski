// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Wilson's theorem primality test.
/// @notice Roski team demo contract. For an integer n > 1, (n-1)! ≡ -1 (mod n) if and only if n is prime.
///         The factorial is computed modulo n, so the test is exact. n is capped so the loop stays short.
contract WilsonsTheorem {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    /// @notice Largest n this contract will test.
    uint256 public constant MAX = 4096;

    error OutOfRange();

    /// @notice (n-1)! mod n, for 2 <= n <= MAX. Wilson's theorem says this equals n-1 exactly when n is prime.
    function factorialMod(uint256 n) public pure returns (uint256 fact) {
        if (n < 2 || n > MAX) revert OutOfRange();
        fact = 1;
        for (uint256 i = 2; i < n; ++i) fact = mulmod(fact, i, n);
    }

    /// @notice True exactly when n is prime, for 2 <= n <= MAX.
    function isPrime(uint256 n) external pure returns (bool) {
        return factorialMod(n) == n - 1;
    }
}
