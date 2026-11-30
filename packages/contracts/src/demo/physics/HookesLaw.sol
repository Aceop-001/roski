// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Hooke's law for an ideal spring.
/// @notice Roski team demo contract. Restoring force F = -kx and stored energy U = kx^2/2.
/// @dev Stiffness k is N/m, extension x is metres, force is newtons, energy is joules, all 1e18 fixed point.
///      x is signed: positive extension gives a negative (pull-back) force. Division truncates toward zero.
contract HookesLaw {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    int256 internal constant WAD = 1e18;
    uint256 internal constant UWAD = 1e18;

    error Overflow();

    /// @notice Restoring force along the spring axis, newtons.
    function force(uint256 stiffness, int256 extension) external pure returns (int256) {
        if (stiffness > uint256(type(int256).max)) revert Overflow();
        return -_wad(int256(stiffness), extension);
    }

    /// @notice Elastic potential energy, joules. Depends on x^2, so the sign of the extension does not matter.
    function energy(uint256 stiffness, int256 extension) external pure returns (uint256) {
        if (extension == type(int256).min) revert Overflow();
        if (stiffness > uint256(type(int256).max)) revert Overflow();
        int256 x = extension < 0 ? -extension : extension;
        // U_wad = k_wad * (x_wad^2 / 1e18) / (2 * 1e18)
        uint256 x2 = uint256(_wad(x, x));
        if (stiffness != 0 && x2 > type(uint256).max / stiffness) revert Overflow();
        return stiffness * x2 / (2 * UWAD);
    }

    function _wad(int256 a, int256 b) private pure returns (int256) {
        return _mul(a, b) / WAD;
    }

    function _mul(int256 a, int256 b) private pure returns (int256) {
        if (a == 0 || b == 0) return 0;
        if (a == type(int256).min || b == type(int256).min) revert Overflow();
        int256 aa = a < 0 ? -a : a;
        int256 bb = b < 0 ? -b : b;
        if (aa > type(int256).max / bb) revert Overflow();
        return a * b;
    }
}
