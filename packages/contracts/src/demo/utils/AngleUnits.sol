// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Degrees and radians.
/// @notice Roski team demo contract.
/// @dev Angles are 1e18 fixed point. π is round-half-up of π * 1e18 =
///      3_141_592_653_589_793_238. One half-turn (180e18 degrees) converts to exactly that π,
///      and a full turn converts to exactly 2π. Results are floor of the exact rational.
contract AngleUnits {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    uint256 internal constant WAD = 1e18;
    uint256 public constant PI = 3_141_592_653_589_793_238;

    error ZeroOwner();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Radians from degrees.
    function radiansFromDegrees(uint256 degreesWad) external pure returns (uint256) {
        return MulDiv.mulDiv(degreesWad, PI, 180 * WAD);
    }

    /// @notice Degrees from radians.
    function degreesFromRadians(uint256 radiansWad) external pure returns (uint256) {
        return MulDiv.mulDiv(radiansWad, 180 * WAD, PI);
    }
}
