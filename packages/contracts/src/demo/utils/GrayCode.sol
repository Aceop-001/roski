// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Binary-reflected Gray code.
/// @notice Roski team demo contract. Adjacent Gray codes differ by exactly one bit.
///         `toGray(n) = n xor (n >> 1)`, and `fromGray` inverts it for every uint256.
contract GrayCode {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error BadWidth();
    error OutOfRange();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    function toGray(uint256 n) external pure returns (uint256) {
        return n ^ (n >> 1);
    }

    function fromGray(uint256 g) external pure returns (uint256 n) {
        n = g;
        uint256 m = g >> 1;
        while (m != 0) {
            n ^= m;
            m >>= 1;
        }
    }

    /// @notice Gray code of n, which must fit in `bits` bits. `bits` is 1..256.
    function toGrayBits(uint256 n, uint256 bits) external pure returns (uint256) {
        if (bits == 0 || bits > 256) revert BadWidth();
        if (bits != 256 && n >= (uint256(1) << bits)) revert OutOfRange();
        return n ^ (n >> 1);
    }
}
