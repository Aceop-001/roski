// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Celsius, kelvin and Fahrenheit.
/// @notice Roski team demo contract.
/// @dev Temperatures are 1e18 fixed point. 0 °C = 273.15 K = 32 °F. Absolute zero is -273.15 °C.
///      The Fahrenheit scale uses F = C*9/5 + 32, with division toward zero.
contract Temperature {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    int256 internal constant WAD = 1e18;
    /// @notice 273.15 K, in 1e18 fixed point.
    int256 internal constant OFFSET = 273_150_000_000_000_000_000;

    error ZeroOwner();
    error BelowAbsoluteZero();
    error Overflow();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Kelvin from Celsius. Absolute zero maps to 0.
    function toKelvin(int256 celsius) external pure returns (uint256) {
        if (celsius < -OFFSET) revert BelowAbsoluteZero();
        return uint256(celsius + OFFSET);
    }

    /// @notice Celsius from kelvin.
    function toCelsius(uint256 kelvin) external pure returns (int256) {
        if (kelvin > uint256(type(int256).max)) revert Overflow();
        return int256(kelvin) - OFFSET;
    }

    /// @notice Fahrenheit from Celsius.
    function toFahrenheit(int256 celsius) external pure returns (int256) {
        if (celsius > type(int256).max / 9 || celsius < type(int256).min / 9) revert Overflow();
        return celsius * 9 / 5 + 32 * WAD;
    }

    /// @notice Celsius from Fahrenheit.
    function toCelsiusFromFahrenheit(int256 fahrenheit) external pure returns (int256) {
        int256 shifted = fahrenheit - 32 * WAD;
        if (shifted > type(int256).max / 5 || shifted < type(int256).min / 5) revert Overflow();
        return shifted * 5 / 9;
    }
}
