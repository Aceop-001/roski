// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Collatz (3n + 1) stopping time.
contract CollatzSteps is Owned {
    error Zero();
    error TooManySteps();
    uint256 public constant MAX_STEPS = 1000;
    /// steps for n to reach 1 under n -> n/2 (even), 3n+1 (odd); reverts past MAX_STEPS or on overflow.
    function steps(uint256 n) external pure returns (uint256 s) {
        if (n == 0) revert Zero();
        while (n != 1) {
            n = n & 1 == 0 ? n >> 1 : 3 * n + 1;
            if (++s > MAX_STEPS) revert TooManySteps();
        }
    }
}
