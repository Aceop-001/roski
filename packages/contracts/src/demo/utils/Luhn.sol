// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Luhn checksum.
/// @notice Roski team demo contract. The Luhn algorithm used by payment-card numbers and many decimal ids.
///         From the right, every second digit is doubled, and a doubled digit above 9 is reduced by 9.
///         A payload is valid when the total is divisible by 10.
contract Luhn {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error Empty();
    error NonDigit();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice True when `digits` includes a correct Luhn check digit.
    function isValid(string calldata digits) external pure returns (bool) {
        return _sum(bytes(digits)) % 10 == 0;
    }

    /// @notice The check digit (0-9) to append to `payload` so the result passes `isValid`.
    function checkDigit(string calldata payload) external pure returns (uint8) {
        uint256 sum = _sumDoubledFromLeftOfCheck(bytes(payload));
        return uint8((10 - (sum % 10)) % 10);
    }

    function _sum(bytes calldata b) private pure returns (uint256 sum) {
        if (b.length == 0) revert Empty();
        uint256 alt;
        for (uint256 i = b.length; i > 0; --i) {
            uint256 d = _digit(b[i - 1]);
            if (alt % 2 == 1) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
            ++alt;
        }
    }

    /// @dev Sum a payload that does not yet include its check digit. The future check digit is the
    ///      rightmost character, so doubling starts at the rightmost payload digit.
    function _sumDoubledFromLeftOfCheck(bytes calldata b) private pure returns (uint256 sum) {
        if (b.length == 0) revert Empty();
        uint256 alt = 1;
        for (uint256 i = b.length; i > 0; --i) {
            uint256 d = _digit(b[i - 1]);
            if (alt % 2 == 1) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
            ++alt;
        }
    }

    function _digit(bytes1 c) private pure returns (uint256) {
        if (c < "0" || c > "9") revert NonDigit();
        return uint256(uint8(c) - 48);
    }
}
