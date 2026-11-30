// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {Owned} from "./Owned.sol";

/// @title Deterministic Miller–Rabin primality test for 64-bit integers.
/// @notice The witnesses 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37 decide every n < 2^64 exactly.
contract MillerRabin is Owned {
    function isPrime(uint64 n) external pure returns (bool) {
        if (n < 2) return false;
        uint64[12] memory w = [uint64(2), 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];
        for (uint256 i; i < 12; i++) { if (n == w[i]) return true; if (n % w[i] == 0) return false; }
        uint256 d = n - 1; uint256 s;
        while (d & 1 == 0) { d >>= 1; s++; }
        for (uint256 i; i < 12; i++) {
            uint256 x = _pow(w[i], d, n);
            if (x == 1 || x == n - 1) continue;
            bool composite = true;
            for (uint256 r = 1; r < s; r++) { x = mulmod(x, x, n); if (x == n - 1) { composite = false; break; } }
            if (composite) return false;
        }
        return true;
    }
    function _pow(uint256 b, uint256 e, uint256 m) private pure returns (uint256 r) {
        r = 1; b %= m;
        while (e != 0) { if (e & 1 == 1) r = mulmod(r, b, m); b = mulmod(b, b, m); e >>= 1; }
    }
}
