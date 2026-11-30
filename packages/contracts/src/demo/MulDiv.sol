// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Full-precision multiply-divide and integer square root.
/// @notice Roski team demo helper. Inlined into demo contracts; it is not a passport contract.
/// @dev `mulDiv` is Remco Bloemen's 512-bit algorithm (MIT), with Uniswap's later edits, adapted to
///      revert with this library's errors. Bit operations that are modular by construction sit in the
///      unchecked block; the result itself is checked against overflow.
library MulDiv {
    error Overflow();
    error ZeroDivisor();

    /// @notice floor(x * y / denominator). Reverts if the denominator is zero or the result does not fit in uint256.
    function mulDiv(uint256 x, uint256 y, uint256 denominator) internal pure returns (uint256 result) {
        unchecked {
            uint256 prod0 = x * y;
            uint256 prod1;
            assembly {
                let mm := mulmod(x, y, not(0))
                prod1 := sub(sub(mm, prod0), lt(mm, prod0))
            }
            if (prod1 == 0) {
                if (denominator == 0) revert ZeroDivisor();
                return prod0 / denominator;
            }
            if (denominator <= prod1) revert Overflow();
            uint256 remainder;
            assembly {
                remainder := mulmod(x, y, denominator)
                prod1 := sub(prod1, gt(remainder, prod0))
                prod0 := sub(prod0, remainder)
            }
            uint256 twos = denominator & (0 - denominator);
            assembly {
                denominator := div(denominator, twos)
                prod0 := div(prod0, twos)
                twos := add(div(sub(0, twos), twos), 1)
            }
            prod0 |= prod1 * twos;
            uint256 inverse = (3 * denominator) ^ 2;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            result = prod0 * inverse;
        }
    }

    /// @notice floor(sqrt(n)), by Newton iteration from a power-of-two start.
    function isqrt(uint256 n) internal pure returns (uint256 x) {
        if (n < 2) return n;
        x = uint256(1) << ((_bitLength(n) + 1) >> 1);
        uint256 y;
        unchecked {
            y = (x + n / x) >> 1;
            while (y < x) {
                x = y;
                y = (x + n / x) >> 1;
            }
        }
    }

    function _bitLength(uint256 n) private pure returns (uint256 r) {
        if (n == 0) return 0;
        for (uint256 s = 128; s != 0; s >>= 1) {
            if (n >> s != 0) {
                n >>= s;
                r += s;
            }
        }
        r += 1;
    }
}
