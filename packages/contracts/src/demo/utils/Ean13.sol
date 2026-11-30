// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title EAN-13 check digit.
/// @notice Roski team demo contract. The GS1 mod-10 check used on EAN-13 barcodes. From the left of the
///         twelve data digits, weights alternate 1, 3, 1, 3. The check digit makes the weighted sum
///         divisible by 10.
contract Ean13 {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error BadLength();
    error NonDigit();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Check digit for the first 12 digits.
    function checkDigit(string calldata first12) external pure returns (uint8) {
        bytes calldata b = bytes(first12);
        if (b.length != 12) revert BadLength();
        uint256 sum = _weighted(b, 12);
        return uint8((10 - (sum % 10)) % 10);
    }

    /// @notice True when all 13 digits are numeric and the last is the EAN-13 check digit.
    function isValid(string calldata digits) external pure returns (bool) {
        bytes calldata b = bytes(digits);
        if (b.length != 13) revert BadLength();
        return _weighted(b, 13) % 10 == 0;
    }

    function _weighted(bytes calldata b, uint256 n) private pure returns (uint256 sum) {
        for (uint256 i; i < n; ++i) {
            uint256 d = _digit(b[i]);
            sum += (i % 2 == 0) ? d : d * 3;
        }
    }

    function _digit(bytes1 c) private pure returns (uint256) {
        if (c < "0" || c > "9") revert NonDigit();
        return uint256(uint8(c) - 48);
    }
}
