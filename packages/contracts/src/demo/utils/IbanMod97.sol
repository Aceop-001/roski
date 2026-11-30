// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title IBAN MOD-97 check.
/// @notice Roski team demo contract. ISO 13616 checksum: rearrange the first four characters to the end,
///         replace A..Z by 10..35, and accept the IBAN when the integer value is 1 modulo 97.
///         Spaces are rejected. Length is 15..34. The first two characters are letters and the next two are digits.
contract IbanMod97 {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error BadLength();
    error BadChar();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice True when the IBAN checksum is correct. Malformed input reverts.
    function isValid(string calldata iban) external pure returns (bool) {
        bytes calldata b = bytes(iban);
        uint256 n = b.length;
        if (n < 15 || n > 34) revert BadLength();
        if (!_letter(b[0]) || !_letter(b[1]) || !_digit(b[2]) || !_digit(b[3])) revert BadChar();
        uint256 acc;
        for (uint256 k; k < n; ++k) {
            bytes1 c = b[(k + 4) % n];
            uint256 v = _value(c);
            if (v >= 10) {
                acc = (acc * 10 + v / 10) % 97;
                acc = (acc * 10 + v % 10) % 97;
            } else {
                acc = (acc * 10 + v) % 97;
            }
        }
        return acc == 1;
    }

    function _letter(bytes1 c) private pure returns (bool) {
        return c >= "A" && c <= "Z";
    }

    function _digit(bytes1 c) private pure returns (bool) {
        return c >= "0" && c <= "9";
    }

    function _value(bytes1 c) private pure returns (uint256) {
        if (_digit(c)) return uint256(uint8(c) - 48);
        if (_letter(c)) return uint256(uint8(c) - 55);
        revert BadChar();
    }
}
