// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Kilograms, grams and international pounds.
/// @notice Roski team demo contract.
/// @dev Masses are 1e18 fixed point. 1 kilogram = 1000 grams exactly.
///      The international avoirdupois pound is 0.45359237 kg exactly, so the conversion factor is
///      45_359_237 / 100_000_000. Results truncate toward zero.
contract MassUnits {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error Overflow();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    function kilogramsFromGrams(uint256 grams) external pure returns (uint256) {
        return grams / 1000;
    }

    function gramsFromKilograms(uint256 kilograms) external pure returns (uint256) {
        if (kilograms > type(uint256).max / 1000) revert Overflow();
        return kilograms * 1000;
    }

    function kilogramsFromPounds(uint256 pounds) external pure returns (uint256) {
        return _mulDiv(pounds, 45_359_237, 100_000_000);
    }

    function poundsFromKilograms(uint256 kilograms) external pure returns (uint256) {
        return _mulDiv(kilograms, 100_000_000, 45_359_237);
    }

    function _mulDiv(uint256 a, uint256 b, uint256 den) private pure returns (uint256) {
        if (a != 0 && b > type(uint256).max / a) revert Overflow();
        return a * b / den;
    }
}
