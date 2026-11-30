// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Mass-energy equivalence.
/// @notice Roski team demo contract. E = mc^2.
/// @dev Mass is kilograms and energy is joules, both 1e18 fixed point.
///      c = 299_792_458 m/s exactly, so c^2 = 89_875_517_873_681_764 exactly.
///      Because both sides carry one 1e18 factor, E_wad = mass_wad * c^2 with no further scaling.
contract MassEnergy {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    /// @notice c^2 with c = 299792458 m/s.
    uint256 public constant C_SQUARED = 89_875_517_873_681_764;

    error Overflow();

    /// @notice Rest energy in joules of a mass at rest.
    function energy(uint256 mass_) external pure returns (uint256) {
        if (mass_ > type(uint256).max / C_SQUARED) revert Overflow();
        return mass_ * C_SQUARED;
    }

    /// @notice Mass in kilograms whose rest energy is `energy_`, truncating any remainder below c^2 joules.
    function mass(uint256 energy_) external pure returns (uint256) {
        return energy_ / C_SQUARED;
    }
}
