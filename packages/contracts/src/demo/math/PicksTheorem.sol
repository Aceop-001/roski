// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Pick's theorem for a simple lattice polygon.
/// @notice Roski team demo contract. Area = I + B/2 - 1, where I is the number of interior lattice
///         points and B is the number of boundary lattice points. A simple lattice polygon has B >= 3
///         and area at least 1/2. Area is returned both as an exact multiple of 1/2 and as 1e18 fixed point.
contract PicksTheorem {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 internal constant WAD = 1e18;
    /// @notice Inputs above this are rejected so the wad product cannot overflow.
    uint256 public constant MAX_POINTS = 1e36;

    error NotAPolygon();
    error TooLarge();

    /// @notice Twice the area, an integer: 2*I + B - 2.
    function areaTwice(uint256 interior, uint256 boundary) public pure returns (uint256) {
        if (boundary < 3) revert NotAPolygon();
        if (interior > MAX_POINTS || boundary > MAX_POINTS) revert TooLarge();
        return 2 * interior + boundary - 2;
    }

    /// @notice Area in square units as 1e18 fixed point. Half a square is 5e17.
    function areaWad(uint256 interior, uint256 boundary) external pure returns (uint256) {
        return areaTwice(interior, boundary) * (WAD / 2);
    }
}
