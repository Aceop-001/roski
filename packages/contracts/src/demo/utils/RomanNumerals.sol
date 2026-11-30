// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Roman numerals.
/// @notice Roski team demo contract. Converts integers 1..3999 to canonical Roman numerals and back.
///         Subtractive pairs are limited to IV, IX, XL, XC, CD and CM. A string is accepted only when
///         re-encoding its value reproduces it, so IIII and VV are rejected.
contract RomanNumerals {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error OutOfRange();
    error InvalidRoman();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Canonical Roman numeral for n in 1..3999.
    function toRoman(uint256 n) public pure returns (string memory) {
        if (n == 0 || n > 3999) revert OutOfRange();
        uint256[13] memory values = [uint256(1000), 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
        bytes memory out = new bytes(16);
        uint256 len;
        uint256 rest = n;
        for (uint256 i; i < 13; ++i) {
            while (rest >= values[i]) {
                rest -= values[i];
                len = _append(out, len, i);
            }
        }
        bytes memory trimmed = new bytes(len);
        for (uint256 i; i < len; ++i) trimmed[i] = out[i];
        return string(trimmed);
    }

    /// @notice Integer value of a canonical Roman numeral.
    function fromRoman(string calldata text) external pure returns (uint256 total) {
        bytes calldata b = bytes(text);
        if (b.length == 0 || b.length > 15) revert InvalidRoman();
        uint256 i;
        while (i < b.length) {
            uint256 v = _value(b[i]);
            if (i + 1 < b.length) {
                uint256 w = _value(b[i + 1]);
                if (w > v) {
                    if (!_subtractive(v, w)) revert InvalidRoman();
                    total += w - v;
                    i += 2;
                    continue;
                }
            }
            total += v;
            ++i;
        }
        if (total == 0 || total > 3999) revert InvalidRoman();
        if (keccak256(bytes(toRoman(total))) != keccak256(b)) revert InvalidRoman();
    }

    function _append(bytes memory out, uint256 len, uint256 place) private pure returns (uint256) {
        bytes memory pair = _pair(place);
        for (uint256 k; k < pair.length; ++k) out[len++] = pair[k];
        return len;
    }

    function _pair(uint256 place) private pure returns (bytes memory) {
        if (place == 0) return "M";
        if (place == 1) return "CM";
        if (place == 2) return "D";
        if (place == 3) return "CD";
        if (place == 4) return "C";
        if (place == 5) return "XC";
        if (place == 6) return "L";
        if (place == 7) return "XL";
        if (place == 8) return "X";
        if (place == 9) return "IX";
        if (place == 10) return "V";
        if (place == 11) return "IV";
        return "I";
    }

    function _value(bytes1 c) private pure returns (uint256) {
        if (c == "I") return 1;
        if (c == "V") return 5;
        if (c == "X") return 10;
        if (c == "L") return 50;
        if (c == "C") return 100;
        if (c == "D") return 500;
        if (c == "M") return 1000;
        revert InvalidRoman();
    }

    function _subtractive(uint256 smaller, uint256 larger) private pure returns (bool) {
        if (smaller == 1) return larger == 5 || larger == 10;
        if (smaller == 10) return larger == 50 || larger == 100;
        if (smaller == 100) return larger == 500 || larger == 1000;
        return false;
    }
}
