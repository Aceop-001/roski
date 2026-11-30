// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title UUID textual form.
/// @notice Roski team demo contract. Checks the 8-4-4-4-12 hex form of a UUID, reads the version nibble,
///         and reports whether the variant bits are the RFC 4122 value 10xx.
contract UuidFormat {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidUuid();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice True for 36 characters of hex with hyphens in the UUID positions. Case is ignored.
    function isUuid(string calldata text) public pure returns (bool) {
        bytes calldata b = bytes(text);
        if (b.length != 36) return false;
        for (uint256 i; i < 36; ++i) {
            if (i == 8 || i == 13 || i == 18 || i == 23) {
                if (b[i] != "-") return false;
            } else if (!_isHex(b[i])) {
                return false;
            }
        }
        return true;
    }

    /// @notice Version nibble (the first hex digit of the third group).
    function version(string calldata text) external pure returns (uint8) {
        if (!isUuid(text)) revert InvalidUuid();
        return _hex(bytes(text)[14]);
    }

    /// @notice True when the variant nibble is 8, 9, a or b, the RFC 4122 variant.
    function isRfc4122(string calldata text) external pure returns (bool) {
        if (!isUuid(text)) revert InvalidUuid();
        uint8 n = _hex(bytes(text)[19]);
        return n >= 8 && n <= 11;
    }

    function _isHex(bytes1 c) private pure returns (bool) {
        return (c >= "0" && c <= "9") || (c >= "a" && c <= "f") || (c >= "A" && c <= "F");
    }

    function _hex(bytes1 c) private pure returns (uint8) {
        if (c >= "0" && c <= "9") return uint8(c) - 48;
        if (c >= "a" && c <= "f") return uint8(c) - 87;
        if (c >= "A" && c <= "F") return uint8(c) - 55;
        revert InvalidUuid();
    }
}
