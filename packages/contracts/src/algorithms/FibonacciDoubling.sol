// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Fibonacci numbers by fast doubling: F(2k) = F(k)(2F(k+1) - F(k)), F(2k+1) = F(k)^2 + F(k+1)^2.
contract FibonacciDoubling is Owned {
    error TooLarge();
    uint256 public constant MAX_N = 370;          // F(370) is the largest Fibonacci number below 2^256
    function fib(uint256 n) external pure returns (uint256) {
        if (n > MAX_N) revert TooLarge();
        (uint256 a,) = _fib(n);
        return a;
    }
    /// returns (F(n), F(n+1)) using O(log n) steps; for n = MAX_N, F(n+1) is reduced mod 2^256 (it is never returned).
    function _fib(uint256 n) private pure returns (uint256 a, uint256 b) {
        if (n == 0) return (0, 1);
        (uint256 x, uint256 y) = _fib(n >> 1);
        unchecked {
            uint256 c = x * (2 * y - x);              // F(2k)
            uint256 d = x * x + y * y;                // F(2k+1)
            return n & 1 == 0 ? (c, d) : (d, c + d);
        }
    }
}
