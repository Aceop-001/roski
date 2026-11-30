// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Newton's (Babylonian) method for the integer square root.
contract NewtonSqrt is Owned {
    /// floor(sqrt(x)): start above the root and iterate x_{k+1} = (x_k + n / x_k) / 2 until it stops falling.
    function isqrt(uint256 n) external pure returns (uint256) {
        if (n < 2) return n;
        uint256 x = n;
        uint256 y = (n >> 1) + (n & 1);           // (x + n/x) / 2 with x = n, i.e. floor((n + 1) / 2), without overflow
        while (y < x) { x = y; y = (x + n / x) >> 1; }
        return x;
    }
}
