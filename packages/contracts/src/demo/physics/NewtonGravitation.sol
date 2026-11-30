// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Newton's law of gravitation.
/// @notice Roski team demo contract. F = G m1 m2 / r^2.
/// @dev Masses are kilograms, distance is metres, force is newtons, each as 1e18 fixed point.
///      G is the CODATA 2018 value 6.67430e-11 m^3 kg^-1 s^-2, stored as G * 1e18 = 66_743_000.
///      The returned force is floor(G_wad * m1 * m2 / r^2). r^2 must fit in uint256, which covers
///      solar-system distances in this scaling (1 AU is about 1.5e29 wad).
contract NewtonGravitation {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    /// @notice G * 1e18, with G = 6.67430e-11.
    uint256 public constant GRAVITATION = 66_743_000;

    error ZeroDistance();
    error Overflow();

    /// @notice Attractive force in newtons (1e18 fixed point) between two point masses.
    function force(uint256 mass1, uint256 mass2, uint256 distance) external pure returns (uint256) {
        if (distance == 0) revert ZeroDistance();
        if (mass1 != 0 && GRAVITATION > type(uint256).max / mass1) revert Overflow();
        if (distance > type(uint256).max / distance) revert Overflow();
        return MulDiv.mulDiv(GRAVITATION * mass1, mass2, distance * distance);
    }
}
