// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title IPv4 parse and pack.
/// @notice Roski team demo contract. Parses dotted decimal, packs four octets into a uint32, and renders
///         the address back. A leading zero on an octet is rejected, so "01.2.3.4" is not "1.2.3.4".
///         A single 0 is allowed. Octets are 0..255.
contract IPv4Address {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidIPv4();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Pack four octets, most significant first. pack(192, 168, 0, 1) is 0xc0a80001.
    function pack(uint8 a, uint8 b, uint8 c, uint8 d) external pure returns (uint32) {
        return (uint32(a) << 24) | (uint32(b) << 16) | (uint32(c) << 8) | uint32(d);
    }

    /// @notice Split a packed address into octets, most significant first.
    function unpack(uint32 ip) external pure returns (uint8 a, uint8 b, uint8 c, uint8 d) {
        a = uint8(ip >> 24);
        b = uint8(ip >> 16);
        c = uint8(ip >> 8);
        d = uint8(ip);
    }

    /// @notice Parse "a.b.c.d".
    function parse(string calldata text) external pure returns (uint32 ip) {
        bytes calldata b = bytes(text);
        uint256 pos;
        for (uint256 part; part < 4; ++part) {
            if (part > 0) {
                if (pos >= b.length || b[pos] != ".") revert InvalidIPv4();
                ++pos;
            }
            uint256 start = pos;
            uint256 val;
            while (pos < b.length && b[pos] >= "0" && b[pos] <= "9") {
                val = val * 10 + uint256(uint8(b[pos]) - 48);
                if (val > 255) revert InvalidIPv4();
                ++pos;
            }
            uint256 digits = pos - start;
            if (digits == 0 || digits > 3) revert InvalidIPv4();
            if (digits > 1 && b[start] == "0") revert InvalidIPv4();
            ip = (ip << 8) | uint32(val);
        }
        if (pos != b.length) revert InvalidIPv4();
    }

    /// @notice Dotted decimal without leading zeros.
    function toString(uint32 ip) external pure returns (string memory) {
        bytes memory out = new bytes(15);
        uint256 len;
        for (uint256 part; part < 4; ++part) {
            if (part > 0) out[len++] = ".";
            uint256 val = uint256(uint8(ip >> (8 * (3 - part))));
            len = _write(out, len, val);
        }
        bytes memory trimmed = new bytes(len);
        for (uint256 i; i < len; ++i) trimmed[i] = out[i];
        return string(trimmed);
    }

    function _write(bytes memory out, uint256 len, uint256 val) private pure returns (uint256) {
        if (val >= 100) {
            out[len++] = bytes1(uint8(48 + val / 100));
            val %= 100;
            out[len++] = bytes1(uint8(48 + val / 10));
            out[len++] = bytes1(uint8(48 + val % 10));
        } else if (val >= 10) {
            out[len++] = bytes1(uint8(48 + val / 10));
            out[len++] = bytes1(uint8(48 + val % 10));
        } else {
            out[len++] = bytes1(uint8(48 + val));
        }
        return len;
    }
}
