// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Population count and trailing zeros.
/// @notice Roski team demo contract. Hamming weight of a 256-bit word, plus the number of trailing zero bits.
contract Popcount {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error ZeroWord();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Number of 1-bits in x. Bytes are reduced with the SWAR nibble sum, then added.
    ///         A full word has 256 one-bits, which does not fit in the final byte of a multiply-fold,
    ///         so the 32 byte-counts are added explicitly.
    function popcount(uint256 x) public pure returns (uint256 n) {
        unchecked {
            x -= (x >> 1) & 0x5555555555555555555555555555555555555555555555555555555555555555;
            x = (x & 0x3333333333333333333333333333333333333333333333333333333333333333)
                + ((x >> 2) & 0x3333333333333333333333333333333333333333333333333333333333333333);
            x = (x + (x >> 4)) & 0x0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f;
        }
        for (uint256 i; i < 32; ++i) {
            n += x & 0xff;
            x >>= 8;
        }
    }

    /// @notice True when the number of 1-bits is odd.
    function oddParity(uint256 x) external pure returns (bool) {
        return popcount(x) % 2 == 1;
    }

    /// @notice Index of the lowest set bit. Reverts on zero.
    function trailingZeros(uint256 x) external pure returns (uint256 n) {
        if (x == 0) revert ZeroWord();
        while ((x & 1) == 0) {
            x >>= 1;
            ++n;
        }
    }

    /// @notice Number of differing bits between a and b.
    function hammingDistance(uint256 a, uint256 b) external pure returns (uint256) {
        return popcount(a ^ b);
    }
}
