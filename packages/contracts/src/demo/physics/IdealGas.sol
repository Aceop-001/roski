// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Ideal-gas law.
/// @notice Roski team demo contract. PV = nRT, solved for each variable.
/// @dev Pressure in pascals, volume in m^3, amount in moles, temperature in kelvin, all 1e18 fixed point.
///      R = 8.314462618 J mol^-1 K^-1 (CODATA), stored as R * 1e18 = 8_314_462_618_000_000_000.
///      Results are the floor of the exact rational value. A zero divisor reverts.
contract IdealGas {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 internal constant WAD = 1e18;
    /// @notice Gas constant times 1e18.
    uint256 public constant R = 8_314_462_618_000_000_000;

    error ZeroVolume();
    error ZeroPressure();
    error ZeroAmount();
    error ZeroTemperature();
    error Overflow();

    /// @notice P = nRT/V, pascals.
    function pressure(uint256 amount_, uint256 temperature_, uint256 volume_) external pure returns (uint256) {
        if (volume_ == 0) revert ZeroVolume();
        return _nrt(amount_, temperature_, volume_);
    }

    /// @notice V = nRT/P, cubic metres.
    function volume(uint256 amount_, uint256 temperature_, uint256 pressure_) external pure returns (uint256) {
        if (pressure_ == 0) revert ZeroPressure();
        return _nrt(amount_, temperature_, pressure_);
    }

    /// @notice T = PV/(nR), kelvin.
    function temperature(uint256 pressure_, uint256 volume_, uint256 amount_) external pure returns (uint256) {
        if (amount_ == 0) revert ZeroAmount();
        if (amount_ > type(uint256).max / R) revert Overflow();
        if (volume_ > type(uint256).max / WAD) revert Overflow();
        return MulDiv.mulDiv(pressure_, volume_ * WAD, amount_ * R);
    }

    /// @notice n = PV/(RT), moles.
    function amount(uint256 pressure_, uint256 volume_, uint256 temperature_) external pure returns (uint256) {
        if (temperature_ == 0) revert ZeroTemperature();
        if (temperature_ > type(uint256).max / R) revert Overflow();
        if (volume_ > type(uint256).max / WAD) revert Overflow();
        return MulDiv.mulDiv(pressure_, volume_ * WAD, R * temperature_);
    }

    function _nrt(uint256 amount_, uint256 temperature_, uint256 divisor) private pure returns (uint256) {
        if (amount_ != 0 && R > type(uint256).max / amount_) revert Overflow();
        if (divisor > type(uint256).max / WAD) revert Overflow();
        return MulDiv.mulDiv(amount_ * R, temperature_, WAD * divisor);
    }
}
