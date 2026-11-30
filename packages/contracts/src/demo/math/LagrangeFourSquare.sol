// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Lagrange's four-square representation.
/// @notice Roski team demo contract. Every natural number is a sum of four integer squares.
///         Returns one representation a >= b >= c >= d with a^2 + b^2 + c^2 + d^2 = n, for n <= 1_000_000.
///         Numbers of the form 4^k(8m+7) are exactly those that need all four squares; the search uses that fact
///         and Legendre's three-square theorem so it does not scan the whole range.
contract LagrangeFourSquare {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 public constant MAX = 1_000_000;

    error TooLarge();
    error NoRepresentation();

    /// @notice Some a >= b >= c >= d >= 0 whose squares sum to n.
    function represent(uint256 n) external pure returns (uint256 a, uint256 b, uint256 c, uint256 d) {
        if (n > MAX) revert TooLarge();
        uint256 shift;
        uint256 m = n;
        while (m != 0 && m % 4 == 0) {
            m /= 4;
            ++shift;
        }
        if (m % 8 == 7) {
            (a, b, c) = _three(m - 1);
            d = 1;
        } else {
            (a, b, c) = _three(m);
        }
        if (shift != 0) {
            uint256 k = uint256(1) << shift;
            a *= k;
            b *= k;
            c *= k;
            d *= k;
        }
        (a, b, c, d) = _sort(a, b, c, d);
    }

    /// @dev A representation of n as three squares. n is known to admit one (0 allowed).
    function _three(uint256 n) private pure returns (uint256 a, uint256 b, uint256 c) {
        uint256 aMax = _isqrt(n);
        for (uint256 i = aMax + 1; i > 0;) {
            --i;
            uint256 r = n - i * i;
            // Squares are 0 or 1 mod 4, so a sum of two squares is never 3 mod 4.
            if (r % 4 == 3) continue;
            uint256 jMax = _isqrt(r);
            for (uint256 j = jMax + 1; j > 0;) {
                --j;
                uint256 rem = r - j * j;
                uint256 k = _isqrt(rem);
                if (k * k == rem) return (i, j, k);
            }
        }
        revert NoRepresentation();
    }

    function _sort(uint256 a, uint256 b, uint256 c, uint256 d) private pure returns (uint256, uint256, uint256, uint256) {
        if (a < b) (a, b) = (b, a);
        if (c < d) (c, d) = (d, c);
        if (a < c) (a, c) = (c, a);
        if (b < d) (b, d) = (d, b);
        if (b < c) (b, c) = (c, b);
        return (a, b, c, d);
    }

    function _isqrt(uint256 n) private pure returns (uint256 x) {
        if (n < 2) return n;
        x = n;
        uint256 y = (n >> 1) + (n & 1);
        while (y < x) {
            x = y;
            y = (x + n / x) >> 1;
        }
    }
}
