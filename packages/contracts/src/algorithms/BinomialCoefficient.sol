// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Binomial coefficient C(n, k) by the multiplicative formula.
contract BinomialCoefficient is Owned {
    /// C(n, k) = prod_{i=1..k} (n - k + i) / i, using k = min(k, n - k); each partial product is an exact integer.
    /// Reverts (checked arithmetic) if an intermediate product exceeds 2^256.
    function choose(uint256 n, uint256 k) external pure returns (uint256 r) {
        if (k > n) return 0;
        if (k > n - k) k = n - k;
        r = 1;
        for (uint256 i = 1; i <= k; i++) r = r * (n - k + i) / i;
    }
}
