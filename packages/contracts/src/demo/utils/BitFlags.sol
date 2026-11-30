// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Single-bit flags in a 256-bit word.
/// @notice Roski team demo contract. Set, clear, test and toggle one bit, and report the lowest or highest set bit.
contract BitFlags {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error ZeroWord();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    function setBit(uint256 x, uint8 i) external pure returns (uint256) {
        return x | (uint256(1) << i);
    }

    function clearBit(uint256 x, uint8 i) external pure returns (uint256) {
        return x & ~(uint256(1) << i);
    }

    function toggleBit(uint256 x, uint8 i) external pure returns (uint256) {
        return x ^ (uint256(1) << i);
    }

    function hasBit(uint256 x, uint8 i) external pure returns (bool) {
        return (x & (uint256(1) << i)) != 0;
    }

    /// @notice Index of the lowest set bit. Reverts on zero.
    function lowestSet(uint256 x) external pure returns (uint8 i) {
        if (x == 0) revert ZeroWord();
        while ((x & 1) == 0) {
            x >>= 1;
            ++i;
        }
    }

    /// @notice Index of the highest set bit. Reverts on zero.
    function highestSet(uint256 x) external pure returns (uint8 i) {
        if (x == 0) revert ZeroWord();
        i = 255;
        while ((x >> i) == 0) --i;
    }
}
