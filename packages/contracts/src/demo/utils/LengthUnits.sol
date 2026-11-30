// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Metres, millimetres, inches and international feet.
/// @notice Roski team demo contract.
/// @dev Lengths are 1e18 fixed point metres (or the named unit, also 1e18 per one of that unit).
///      The international yard and pound agreement fixes 1 inch = 0.0254 m and 1 foot = 0.3048 m exactly.
///      1 metre = 1000 millimetres exactly. Results truncate toward zero.
contract LengthUnits {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error Overflow();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    function metresFromMillimetres(uint256 millimetres) external pure returns (uint256) {
        return millimetres / 1000;
    }

    function millimetresFromMetres(uint256 metres) external pure returns (uint256) {
        if (metres > type(uint256).max / 1000) revert Overflow();
        return metres * 1000;
    }

    function metresFromInches(uint256 inchesWad) external pure returns (uint256) {
        return _mulDiv(inchesWad, 254, 10_000);
    }

    function inchesFromMetres(uint256 metres) external pure returns (uint256) {
        return _mulDiv(metres, 10_000, 254);
    }

    function metresFromFeet(uint256 feet) external pure returns (uint256) {
        return _mulDiv(feet, 3048, 10_000);
    }

    function feetFromMetres(uint256 metres) external pure returns (uint256) {
        return _mulDiv(metres, 10_000, 3048);
    }

    function _mulDiv(uint256 a, uint256 b, uint256 den) private pure returns (uint256) {
        if (a != 0 && b > type(uint256).max / a) revert Overflow();
        return a * b / den;
    }
}
