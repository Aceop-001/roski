// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Ohm's law.
/// @notice Roski team demo contract. V = IR, and the two rearrangements.
/// @dev Voltage in volts, current in amperes, resistance in ohms, each as 1e18 fixed point.
///      V_wad = I_wad * R_wad / 1e18. Products that do not fit revert.
contract OhmsLaw {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 internal constant WAD = 1e18;

    error ZeroResistance();
    error ZeroCurrent();
    error Overflow();

    /// @notice Voltage drop, volts.
    function voltage(uint256 current_, uint256 resistance_) external pure returns (uint256) {
        return _mulDiv(current_, resistance_, WAD);
    }

    /// @notice Current, amperes.
    function current(uint256 voltage_, uint256 resistance_) external pure returns (uint256) {
        if (resistance_ == 0) revert ZeroResistance();
        return _mulDiv(voltage_, WAD, resistance_);
    }

    /// @notice Resistance, ohms.
    function resistance(uint256 voltage_, uint256 current_) external pure returns (uint256) {
        if (current_ == 0) revert ZeroCurrent();
        return _mulDiv(voltage_, WAD, current_);
    }

    function _mulDiv(uint256 a, uint256 b, uint256 den) private pure returns (uint256) {
        if (a != 0 && b > type(uint256).max / a) revert Overflow();
        return a * b / den;
    }
}
