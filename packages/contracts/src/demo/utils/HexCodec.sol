// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Hexadecimal codec.
/// @notice Roski team demo contract. Encodes bytes as lowercase hex without a 0x prefix, and decodes hex
///         in either case. An odd number of digits, or any non-hex character, is rejected. Empty input
///         encodes and decodes as empty.
contract HexCodec {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error OddLength();
    error BadHex();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    function encode(bytes calldata data) external pure returns (string memory) {
        bytes memory alphabet = "0123456789abcdef";
        bytes memory out = new bytes(data.length * 2);
        for (uint256 i; i < data.length; ++i) {
            out[i * 2] = alphabet[uint8(data[i] >> 4)];
            out[i * 2 + 1] = alphabet[uint8(data[i]) & 0x0f];
        }
        return string(out);
    }

    function decode(string calldata text) external pure returns (bytes memory out) {
        bytes calldata b = bytes(text);
        if (b.length % 2 != 0) revert OddLength();
        out = new bytes(b.length / 2);
        for (uint256 i; i < out.length; ++i) {
            out[i] = bytes1((_hex(b[i * 2]) << 4) | _hex(b[i * 2 + 1]));
        }
    }

    function _hex(bytes1 c) private pure returns (uint8) {
        if (c >= "0" && c <= "9") return uint8(c) - 48;
        if (c >= "a" && c <= "f") return uint8(c) - 87;
        if (c >= "A" && c <= "F") return uint8(c) - 55;
        revert BadHex();
    }
}
