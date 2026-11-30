// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Constant-acceleration displacement.
/// @notice Roski team demo contract. s = ut + at^2/2.
/// @dev Every quantity is a 1e18 fixed-point SI value: u in m/s, a in m/s^2, t in s, s in m.
///      Products that do not fit in int256 revert. Division truncates toward zero.
contract SuvatDisplacement {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    int256 internal constant WAD = 1e18;

    error NegativeTime();
    error Overflow();

    /// @notice Displacement from rest-frame initial velocity `u`, acceleration `a` and elapsed time `t`.
    function displacement(int256 u, int256 a, int256 t) external pure returns (int256) {
        if (t < 0) revert NegativeTime();
        int256 ut = _wad(u, t);
        int256 tt = _wad(t, t);
        return ut + _wad(a, tt) / 2;
    }

    function _wad(int256 x, int256 y) private pure returns (int256) {
        return _mul(x, y) / WAD;
    }

    function _mul(int256 x, int256 y) private pure returns (int256) {
        if (x == 0 || y == 0) return 0;
        if (x == type(int256).min || y == type(int256).min) revert Overflow();
        int256 ax = x < 0 ? -x : x;
        int256 ay = y < 0 ? -y : y;
        if (ax > type(int256).max / ay) revert Overflow();
        return x * y;
    }
}
