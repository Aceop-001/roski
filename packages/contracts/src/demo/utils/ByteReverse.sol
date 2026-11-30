// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Byte-order reversal.
/// @notice Roski team demo contract. Reverses the 32 bytes of a uint256, a chosen low-byte width, or an arbitrary byte string.
/// @dev The uint256 reversal is a permutation of 32 bytes. The shifts are unchecked because a checked
///      shift would overflow on the last byte even though every bit is preserved.
contract ByteReverse {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidWidth();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Reverse all 32 bytes. reverse(0x01) is 0x01 shifted to the top byte.
    function reverse(uint256 x) external pure returns (uint256) {
        return _reverse(x, 32);
    }

    /// @notice Reverse the least-significant `width` bytes and leave the other bytes zero. Width is 1..32.
    function reverseWidth(uint256 x, uint256 width) external pure returns (uint256) {
        if (width == 0 || width > 32) revert InvalidWidth();
        return _reverse(x, width);
    }

    /// @notice Reverse a byte string. Empty input returns empty output.
    function reverseBytes(bytes calldata data) external pure returns (bytes memory out) {
        uint256 n = data.length;
        out = new bytes(n);
        for (uint256 i; i < n; ++i) out[i] = data[n - 1 - i];
    }

    function _reverse(uint256 x, uint256 width) private pure returns (uint256 r) {
        unchecked {
            for (uint256 i; i < width; ++i) {
                r = (r << 8) | (x & 0xff);
                x >>= 8;
            }
        }
    }
}
