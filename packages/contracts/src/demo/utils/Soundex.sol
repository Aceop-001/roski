// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title American Soundex.
/// @notice Roski team demo contract. The National Archives Soundex code of a letter name: the first letter,
///         then three digits from the consonant classes, padded with zeros. H and W are ignored and do not
///         separate equal codes; a vowel or Y does separate them. Input must be A-Z or a-z and non-empty.
contract Soundex {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error Empty();
    error NonLetter();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Four-character Soundex code.
    function soundex(string calldata name) external pure returns (string memory) {
        bytes calldata b = bytes(name);
        if (b.length == 0) revert Empty();
        bytes memory out = new bytes(4);
        uint256 produced;
        uint8 prev;
        for (uint256 i; i < b.length; ++i) {
            bytes1 c = b[i];
            if (c >= "a" && c <= "z") c = bytes1(uint8(c) - 32);
            if (c < "A" || c > "Z") revert NonLetter();
            uint8 code = _code(c);
            if (produced == 0) {
                out[0] = c;
                produced = 1;
                prev = code;
                continue;
            }
            if (code == 0) {
                if (c != "H" && c != "W") prev = 0;
                continue;
            }
            if (code != prev && produced < 4) {
                out[produced++] = bytes1(uint8(48 + code));
                prev = code;
            }
        }
        while (produced < 4) out[produced++] = "0";
        return string(out);
    }

    function _code(bytes1 c) private pure returns (uint8) {
        if (c == "B" || c == "F" || c == "P" || c == "V") return 1;
        if (c == "C" || c == "G" || c == "J" || c == "K" || c == "Q" || c == "S" || c == "X" || c == "Z") return 2;
        if (c == "D" || c == "T") return 3;
        if (c == "L") return 4;
        if (c == "M" || c == "N") return 5;
        if (c == "R") return 6;
        return 0;
    }
}
