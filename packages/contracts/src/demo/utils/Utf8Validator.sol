// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title UTF-8 well-formedness.
/// @notice Roski team demo contract. Accepts a byte string only when it is well-formed UTF-8:
///         no overlong encodings, no surrogate code points, and no code point above U+10FFFF.
///         `count` returns the number of Unicode scalar values.
contract Utf8Validator {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidUtf8();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice True when `data` is well-formed UTF-8, including the empty string.
    function isValid(bytes calldata data) external pure returns (bool) {
        return _scan(data) != type(uint256).max;
    }

    /// @notice Number of scalar values. Reverts if `data` is not well-formed UTF-8.
    function count(bytes calldata data) external pure returns (uint256 n) {
        n = _scan(data);
        if (n == type(uint256).max) revert InvalidUtf8();
    }

    /// @dev Scalar count, or `type(uint256).max` when the bytes are not well-formed UTF-8.
    function _scan(bytes calldata data) private pure returns (uint256 scalars) {
        uint256 i;
        uint256 n = data.length;
        while (i < n) {
            bytes1 c = data[i];
            if (c < 0x80) {
                ++i;
                ++scalars;
                continue;
            }
            uint256 need;
            if (c >= 0xC2 && c <= 0xDF) need = 2;
            else if (c >= 0xE0 && c <= 0xEF) need = 3;
            else if (c >= 0xF0 && c <= 0xF4) need = 4;
            else return type(uint256).max;
            if (i + need > n) return type(uint256).max;
            for (uint256 j = 1; j < need; ++j) {
                if ((uint8(data[i + j]) & 0xC0) != 0x80) return type(uint256).max;
            }
            if (need == 3) {
                if (c == 0xE0 && data[i + 1] < 0xA0) return type(uint256).max;
                if (c == 0xED && data[i + 1] >= 0xA0) return type(uint256).max;
            } else if (need == 4) {
                if (c == 0xF0 && data[i + 1] < 0x90) return type(uint256).max;
                if (c == 0xF4 && data[i + 1] >= 0x90) return type(uint256).max;
            }
            i += need;
            ++scalars;
        }
    }
}
