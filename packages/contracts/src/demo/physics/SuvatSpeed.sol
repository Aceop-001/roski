// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Constant-acceleration speed from v^2 = u^2 + 2as.
/// @notice Roski team demo contract.
/// @dev u in m/s, a in m/s^2, s in m, all 1e18 fixed point. `velocitySquared` is v^2 in m^2/s^2,
///      also 1e18 fixed point (so 36 m^2/s^2 is 36e18, not (36e18)^2). `speed` is |v| in m/s.
///      A negative right-hand side is unreachable and reverts. Division truncates toward zero.
contract SuvatSpeed {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    int256 internal constant WAD = 1e18;
    uint256 internal constant UWAD = 1e18;

    error Impossible();
    error Overflow();

    /// @notice v^2 as a 1e18 fixed-point number of m^2/s^2.
    function velocitySquared(int256 u, int256 a, int256 s) public pure returns (uint256) {
        int256 v2 = _wad(u, u) + _mul(_wad(a, s), 2);
        if (v2 < 0) revert Impossible();
        return uint256(v2);
    }

    /// @notice |v| in m/s, 1e18 fixed point.
    function speed(int256 u, int256 a, int256 s) external pure returns (uint256) {
        uint256 v2 = velocitySquared(u, a, s);
        if (v2 > type(uint256).max / UWAD) revert Overflow();
        return MulDiv.isqrt(v2 * UWAD);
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
