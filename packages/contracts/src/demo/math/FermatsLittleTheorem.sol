// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Fermat's little theorem congruence.
/// @notice Roski team demo contract. Computes a^(p-1) mod p. When p is prime and does not divide a, the residue is 1.
///         A residue of 1 is not a primality proof: some composite moduli satisfy the same congruence.
contract FermatsLittleTheorem {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    error ModulusTooSmall();
    error NotCoprime();

    /// @notice a^(p-1) mod p.
    /// @param a base, any uint256.
    /// @param p modulus, must be at least 2 and must not divide a.
    function residue(uint256 a, uint256 p) public pure returns (uint256) {
        if (p < 2) revert ModulusTooSmall();
        if (a % p == 0) revert NotCoprime();
        return _pow(a % p, p - 1, p);
    }

    /// @notice True when a^(p-1) ≡ 1 (mod p).
    function holds(uint256 a, uint256 p) external pure returns (bool) {
        return residue(a, p) == 1;
    }

    function _pow(uint256 b, uint256 e, uint256 m) private pure returns (uint256 r) {
        r = 1;
        while (e != 0) {
            if ((e & 1) == 1) r = mulmod(r, b, m);
            b = mulmod(b, b, m);
            e >>= 1;
        }
    }
}
