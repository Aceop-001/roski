// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title floor(log2(x)) by binary search on the bit length.
contract IntegerLog2 is Owned {
    error Zero();
    /// index of the highest set bit, found in 8 halving steps (128, 64, ..., 1).
    function log2(uint256 x) external pure returns (uint256 r) {
        if (x == 0) revert Zero();
        for (uint256 s = 128; s != 0; s >>= 1) if (x >> s != 0) { x >>= s; r += s; }
    }
}
