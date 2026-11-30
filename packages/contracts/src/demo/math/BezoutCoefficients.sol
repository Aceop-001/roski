// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Bézout coefficients from the extended Euclidean algorithm.
/// @notice Roski team demo contract. Returns integers x, y and g = gcd(a, b) > 0 (or 0 when a = b = 0)
///         such that a*x + b*y = g, and solves a*x + b*y = c when g divides c.
///         Inputs are bounded by 2^120 so every intermediate product fits in int256.
contract BezoutCoefficients {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    /// @notice Inclusive absolute-value bound on every input.
    int256 public constant MAX = int256(uint256(1) << 120);

    error OutOfRange();
    error NoSolution();

    /// @notice Bézout identity for a and b. g is never negative.
    function coefficients(int256 a, int256 b) public pure returns (int256 x, int256 y, int256 g) {
        if (_abs(a) > uint256(MAX) || _abs(b) > uint256(MAX)) revert OutOfRange();
        uint256 r0 = _abs(a);
        uint256 r1 = _abs(b);
        int256 s0 = 1;
        int256 s1 = 0;
        int256 t0 = 0;
        int256 t1 = 1;
        while (r1 != 0) {
            uint256 q = r0 / r1;
            (r0, r1) = (r1, r0 - q * r1);
            int256 iq = int256(q);
            (s0, s1) = (s1, _subMul(s0, iq, s1));
            (t0, t1) = (t1, _subMul(t0, iq, t1));
        }
        g = int256(r0);
        x = a < 0 ? -s0 : s0;
        y = b < 0 ? -t0 : t0;
    }

    /// @notice A particular solution of a*x + b*y = c. Reverts when gcd(a, b) does not divide c.
    function solve(int256 a, int256 b, int256 c) external pure returns (int256 x, int256 y) {
        if (_abs(c) > uint256(MAX)) revert OutOfRange();
        (int256 x0, int256 y0, int256 g) = coefficients(a, b);
        if (g == 0) {
            if (c != 0) revert NoSolution();
            return (0, 0);
        }
        if (c % g != 0) revert NoSolution();
        int256 k = c / g;
        x = _mul(x0, k);
        y = _mul(y0, k);
    }

    function _subMul(int256 u, int256 q, int256 v) private pure returns (int256) {
        return u - _mul(q, v);
    }

    function _mul(int256 u, int256 v) private pure returns (int256) {
        if (u == 0 || v == 0) return 0;
        if (u == type(int256).min || v == type(int256).min) revert OutOfRange();
        int256 au = u < 0 ? -u : u;
        int256 av = v < 0 ? -v : v;
        if (au > type(int256).max / av) revert OutOfRange();
        return u * v;
    }

    function _abs(int256 v) private pure returns (uint256) {
        if (v == type(int256).min) revert OutOfRange();
        return uint256(v < 0 ? -v : v);
    }
}
