// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Modular inverse by the extended Euclidean algorithm.
contract ModularInverse is Owned {
    error NoInverse();
    /// x with a * x ≡ 1 (mod m), 0 ≤ x < m. Coefficients are tracked mod m so nothing goes negative.
    function inverse(uint256 a, uint256 m) external pure returns (uint256) {
        if (m < 2) revert NoInverse();
        uint256 r0 = m; uint256 r1 = a % m;
        uint256 t0 = 0; uint256 t1 = 1;
        while (r1 != 0) {
            uint256 q = r0 / r1;
            (r0, r1) = (r1, r0 - q * r1);
            (t0, t1) = (t1, addmod(t0, m - mulmod(q, t1, m), m));
        }
        if (r0 != 1) revert NoInverse();
        return t0;
    }
}
