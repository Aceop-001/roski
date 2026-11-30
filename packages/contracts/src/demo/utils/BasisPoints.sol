// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Basis points and wad shares.
/// @notice Roski team demo contract. 10_000 basis points are one whole. A wad share is part/whole in 1e18
///         fixed point, so a half is 5e17.
contract BasisPoints {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    uint256 internal constant WAD = 1e18;

    error ZeroOwner();
    error BpsTooHigh();
    error ZeroDenominator();
    error Overflow();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice `amount * bps / 10_000`. `bps` must be 0..10_000, so the result is never more than `amount`.
    function take(uint256 amount, uint256 bps) external pure returns (uint256) {
        if (bps > 10_000) revert BpsTooHigh();
        return amount * bps / 10_000;
    }

    /// @notice part/whole as 1e18 fixed point.
    function wadShare(uint256 part, uint256 whole) external pure returns (uint256) {
        if (whole == 0) revert ZeroDenominator();
        if (part > type(uint256).max / WAD) revert Overflow();
        return part * WAD / whole;
    }
}
