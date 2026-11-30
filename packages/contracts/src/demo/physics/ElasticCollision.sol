// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title One-dimensional elastic collision.
/// @notice Roski team demo contract. Final velocities of two masses on a line after a perfectly elastic collision:
///         v1 = (u1 (m1 - m2) + 2 m2 u2) / (m1 + m2), and v2 with the labels swapped.
/// @dev Masses are kilograms and velocities are m/s, as 1e18 fixed point. The 1e18 factors cancel, so the
///      same integers are correct in any single consistent scale. Each input's absolute value must be below 2^120
///      so the products fit in int256. Division truncates toward zero.
contract ElasticCollision {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    int256 internal constant LIMIT = int256(uint256(1) << 120);

    error ZeroMass();
    error Magnitude();

    /// @notice Final velocities (v1, v2) in the same unit as u1 and u2.
    function velocities(uint256 mass1, int256 u1, uint256 mass2, int256 u2) external pure returns (int256 v1, int256 v2) {
        if (mass1 == 0 || mass2 == 0) revert ZeroMass();
        int256 m1 = _mass(mass1);
        int256 m2 = _mass(mass2);
        _bound(u1);
        _bound(u2);
        int256 den = m1 + m2;
        v1 = (u1 * (m1 - m2) + 2 * m2 * u2) / den;
        v2 = (u2 * (m2 - m1) + 2 * m1 * u1) / den;
    }

    function _mass(uint256 m) private pure returns (int256 v) {
        if (m > uint256(LIMIT)) revert Magnitude();
        v = int256(m);
    }

    function _bound(int256 v) private pure {
        if (v > LIMIT || v < -LIMIT) revert Magnitude();
    }
}
