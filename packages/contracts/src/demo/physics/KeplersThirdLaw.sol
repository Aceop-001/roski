// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Kepler's third law for a two-body orbit.
/// @notice Roski team demo contract. T^2 = 4 π^2 a^3 / (G M) for a small body around a central mass M,
///         with a the semi-major axis.
/// @dev M is kilograms, a is metres, T is seconds, all 1e18 fixed point.
///      G = 6.67430e-11 (CODATA 2018), stored as G * 1e18 = 66_743_000.
///      4 π^2 is stored as round-half-up of 4 π^2 * 1e18 = 39_478_417_604_357_434_475, with π to 60 places.
///      The integer evaluation is floor(floor(floor(4π² a / 1e18) * a / G) * a / M). `period` is the
///      matching floor square root, in seconds.
contract KeplersThirdLaw {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 internal constant WAD = 1e18;
    uint256 internal constant G = 66_743_000;
    /// @notice round(4 π^2 * 1e18).
    uint256 public constant FOUR_PI_SQUARED = 39_478_417_604_357_434_475;

    error ZeroMass();
    error Overflow();

    /// @notice T^2 in s^2, 1e18 fixed point. Zero when the semi-major axis is zero.
    function periodSquared(uint256 centralMass, uint256 semiMajor) public pure returns (uint256) {
        if (centralMass == 0) revert ZeroMass();
        if (semiMajor == 0) return 0;
        uint256 t = MulDiv.mulDiv(FOUR_PI_SQUARED, semiMajor, WAD);
        t = MulDiv.mulDiv(t, semiMajor, G);
        return MulDiv.mulDiv(t, semiMajor, centralMass);
    }

    /// @notice Orbital period in seconds, 1e18 fixed point.
    function period(uint256 centralMass, uint256 semiMajor) external pure returns (uint256) {
        uint256 t2 = periodSquared(centralMass, semiMajor);
        if (t2 > type(uint256).max / WAD) revert Overflow();
        return MulDiv.isqrt(t2 * WAD);
    }
}
