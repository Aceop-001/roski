// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Euclid's algorithm: greatest common divisor and least common multiple.
contract EuclidGCD is Owned {
    /// gcd(a, b) by repeated remainder; gcd(0, 0) = 0.
    function gcd(uint256 a, uint256 b) public pure returns (uint256) {
        while (b != 0) (a, b) = (b, a % b);
        return a;
    }
    /// lcm(a, b) = a / gcd(a, b) * b (divide first to delay overflow); lcm(x, 0) = 0.
    function lcm(uint256 a, uint256 b) external pure returns (uint256) {
        if (a == 0 || b == 0) return 0;
        return a / gcd(a, b) * b;
    }
}
