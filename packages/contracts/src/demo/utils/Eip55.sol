// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title EIP-55 mixed-case address checksum.
/// @notice Roski team demo contract. Builds and checks the EIP-55 checksum of a 20-byte address.
///         The hex of the address is hashed with keccak256; where that hash nibble is 8 or more,
///         the corresponding letter is written in uppercase.
contract Eip55 {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error BadLength();
    error BadHex();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice "0x" plus 40 checksummed hex characters.
    function toChecksum(address account) public pure returns (string memory) {
        bytes memory alphabet = "0123456789abcdef";
        bytes memory lower = new bytes(40);
        uint160 v = uint160(account);
        for (uint256 i; i < 40; ++i) {
            lower[i] = alphabet[(v >> (4 * (39 - i))) & 0xf];
        }
        bytes32 hash = keccak256(lower);
        bytes memory out = new bytes(42);
        out[0] = "0";
        out[1] = "x";
        for (uint256 i; i < 40; ++i) {
            uint8 nib = uint8((uint256(hash) >> (4 * (63 - i))) & 0xf);
            bytes1 c = lower[i];
            if (nib >= 8 && c >= "a" && c <= "f") c = bytes1(uint8(c) - 32);
            out[i + 2] = c;
        }
        return string(out);
    }

    /// @notice True only when `candidate` is exactly the EIP-55 string of the address it encodes,
    ///         including the lowercase "0x" prefix. Malformed input reverts; a well-formed address in the
    ///         wrong case returns false.
    function isChecksummed(string calldata candidate) external pure returns (bool) {
        address account = parse(candidate);
        bytes memory good = bytes(toChecksum(account));
        bytes calldata got = bytes(candidate);
        if (got.length != good.length) return false;
        for (uint256 i; i < got.length; ++i) if (got[i] != good[i]) return false;
        return true;
    }

    /// @notice Address encoded by a 42-character "0x" hex string. Does not consult the checksum.
    function parse(string calldata candidate) public pure returns (address account) {
        bytes calldata b = bytes(candidate);
        if (b.length != 42) revert BadLength();
        if (b[0] != "0" || b[1] != "x") revert BadHex();
        uint160 v;
        for (uint256 i = 2; i < 42; ++i) {
            uint8 d = _hex(b[i]);
            v = (v << 4) | d;
        }
        account = address(v);
    }

    function _hex(bytes1 c) private pure returns (uint8) {
        if (c >= "0" && c <= "9") return uint8(c) - 48;
        if (c >= "a" && c <= "f") return uint8(c) - 87;
        if (c >= "A" && c <= "F") return uint8(c) - 55;
        revert BadHex();
    }
}
