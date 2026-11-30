// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Overflow-safe average, ceiling division and multiply-divide.
/// @notice Roski team demo contract. `average` rounds toward zero and never overflows.
///         `ceilDiv` rounds away from zero. `mulDiv` is floor(a * b / d) with a full 512-bit product,
///         so it succeeds for inputs whose product does not fit in uint256 as long as the quotient does.
contract SafeArithmetic {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice floor((a + b) / 2) without adding a and b.
    function average(uint256 a, uint256 b) external pure returns (uint256) {
        return (a & b) + ((a ^ b) >> 1);
    }

    /// @notice ceil(a / b). Reverts when b is zero.
    function ceilDiv(uint256 a, uint256 b) external pure returns (uint256) {
        if (b == 0) revert MulDiv.ZeroDivisor();
        return a == 0 ? 0 : (a - 1) / b + 1;
    }

    /// @notice floor(a * b / d). Reverts on a zero divisor or a quotient that does not fit in uint256.
    function mulDiv(uint256 a, uint256 b, uint256 d) external pure returns (uint256) {
        return MulDiv.mulDiv(a, b, d);
    }
}
