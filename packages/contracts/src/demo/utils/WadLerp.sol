// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Linear interpolation and clamping in 1e18 fixed point.
/// @notice Roski team demo contract. `lerp(a, b, t)` is a + (b - a) * t / 1e18 for t in 0..1e18.
///         The endpoints are exact: t = 0 returns a and t = 1e18 returns b.
contract WadLerp {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    uint256 internal constant WAD = 1e18;

    error ZeroOwner();
    error TOutOfRange();
    error EmptyRange();
    error Overflow();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Linear interpolation. `tWad` is 0..1e18.
    function lerp(uint256 a, uint256 b, uint256 tWad) external pure returns (uint256) {
        if (tWad > WAD) revert TOutOfRange();
        if (b >= a) {
            uint256 span = b - a;
            if (span != 0 && tWad > type(uint256).max / span) revert Overflow();
            return a + span * tWad / WAD;
        }
        uint256 spanDown = a - b;
        if (spanDown != 0 && tWad > type(uint256).max / spanDown) revert Overflow();
        return a - spanDown * tWad / WAD;
    }

    /// @notice Clamp x into the inclusive range lo..hi.
    function clamp(uint256 x, uint256 lo, uint256 hi) external pure returns (uint256) {
        if (lo > hi) revert EmptyRange();
        if (x < lo) return lo;
        if (x > hi) return hi;
        return x;
    }
}
