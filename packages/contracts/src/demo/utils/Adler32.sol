// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Adler-32 checksum.
/// @notice Roski team demo contract. The Adler-32 checksum used by zlib. Two running sums modulo 65521 are
///         maintained, s1 starting at 1 and s2 at 0. Empty input returns 1. The ASCII bytes "Wikipedia"
///         checksum to 0x11E60398.
contract Adler32 {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();

    uint256 internal constant MOD = 65521;

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Adler-32 of `data`.
    function adler32(bytes calldata data) external pure returns (uint32) {
        uint256 s1 = 1;
        uint256 s2;
        for (uint256 i; i < data.length; ++i) {
            s1 = (s1 + uint8(data[i])) % MOD;
            s2 = (s2 + s1) % MOD;
        }
        return uint32((s2 << 16) | s1);
    }
}
