// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Catalan numbers by the recurrence C(k+1) = C(k) * 2(2k+1) / (k+2).
contract CatalanNumbers is Owned {
    /// C(0) = 1; each step is an exact division. Reverts (checked arithmetic) once C(k) * 2(2k+1) exceeds 2^256.
    function catalan(uint256 n) external pure returns (uint256 c) {
        c = 1;
        for (uint256 k; k < n; k++) c = c * (2 * (2 * k + 1)) / (k + 2);
    }
}
