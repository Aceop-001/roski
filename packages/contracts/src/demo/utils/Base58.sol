// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Bitcoin base58 alphabet.
/// @notice Roski team demo contract. The base58 alphabet omits 0, O, I and l.
///         `encode` / `decode` convert a uint256; this is the integer base conversion, not a byte-string
///         codec, so there is no separate leading-zero preservation.
contract Base58 {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error Empty();
    error InvalidCharacter();
    error Overflow();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice True when every character is in the base58 alphabet. Empty is false.
    function isBase58(string calldata text) external pure returns (bool) {
        bytes calldata b = bytes(text);
        if (b.length == 0) return false;
        for (uint256 i; i < b.length; ++i) {
            if (_index(b[i]) == type(uint8).max) return false;
        }
        return true;
    }

    /// @notice Alphabet index of one character, 0..57.
    function indexOf(bytes1 char) external pure returns (uint8) {
        uint8 i = _index(char);
        if (i == type(uint8).max) revert InvalidCharacter();
        return i;
    }

    /// @notice Base58 encoding of n. Zero encodes as "1".
    function encode(uint256 n) external pure returns (string memory) {
        bytes memory alphabet = _alphabet();
        if (n == 0) return "1";
        bytes memory rev = new bytes(64);
        uint256 len;
        while (n != 0) {
            rev[len++] = alphabet[n % 58];
            n /= 58;
        }
        bytes memory out = new bytes(len);
        for (uint256 i; i < len; ++i) out[i] = rev[len - 1 - i];
        return string(out);
    }

    /// @notice Integer value of a base58 string. Reverts on an empty string, a bad character, or overflow.
    function decode(string calldata text) external pure returns (uint256 acc) {
        bytes calldata b = bytes(text);
        if (b.length == 0) revert Empty();
        for (uint256 i; i < b.length; ++i) {
            uint8 d = _index(b[i]);
            if (d == type(uint8).max) revert InvalidCharacter();
            if (acc > type(uint256).max / 58) revert Overflow();
            uint256 next = acc * 58;
            if (next > type(uint256).max - d) revert Overflow();
            acc = next + d;
        }
    }

    function _index(bytes1 c) private pure returns (uint8) {
        bytes memory alphabet = _alphabet();
        for (uint8 i; i < 58; ++i) if (alphabet[i] == c) return i;
        return type(uint8).max;
    }

    function _alphabet() private pure returns (bytes memory) {
        return "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    }
}
