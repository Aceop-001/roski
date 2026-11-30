// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Square-and-multiply modular exponentiation.
contract ModExp is Owned {
    error ZeroModulus();
    /// base^exp mod m, scanning exp's bits from least significant; mulmod keeps every product exact.
    function modexp(uint256 base, uint256 exp, uint256 m) external pure returns (uint256 r) {
        if (m == 0) revert ZeroModulus();
        r = 1 % m;
        base %= m;
        while (exp != 0) {
            if (exp & 1 == 1) r = mulmod(r, base, m);
            base = mulmod(base, base, m);
            exp >>= 1;
        }
    }
}
