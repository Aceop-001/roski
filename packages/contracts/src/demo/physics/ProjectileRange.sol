// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {MulDiv} from "../MulDiv.sol";

/// @title Ideal projectile range on flat ground.
/// @notice Roski team demo contract. R = v^2 sin(2θ) / g, with sin taken from a whole-degree lookup.
/// @dev Speed is m/s and range is metres, both 1e18 fixed point. The launch angle is a whole number of
///      degrees from 0 to 90 inclusive, not a fixed-point quantity. g = 9.80665 m/s^2, the standard
///      gravity, stored as g * 1e18 = 9_806_650_000_000_000_000.
///      sin(d°) for d = 0..90 is round-half-up of sin(d · π/180) at 1e18, with the exact values
///      sin 0 = 0, sin 30 = 1/2, sin 45 = sqrt(2)/2, sin 60 = sqrt(3)/2 and sin 90 = 1.
///      sin above 90° is completed by sin(180° - d) = sin d, which is what 2θ needs.
contract ProjectileRange {
    /// @notice Deployer. A later passport claimed by this address is owner-verified.
    address public immutable owner = msg.sender;

    uint256 internal constant WAD = 1e18;
    /// @notice Standard gravity, 9.80665 m/s^2, times 1e18.
    uint256 public constant G = 9_806_650_000_000_000_000;

    error AngleOutOfRange();

    /// @notice Horizontal range in metres for a launch speed and a whole-degree angle.
    function range(uint256 speed, uint256 angleDeg) external pure returns (uint256) {
        if (angleDeg > 90) revert AngleOutOfRange();
        uint256 v2 = MulDiv.mulDiv(speed, speed, WAD);
        return MulDiv.mulDiv(v2, sinDeg(angleDeg * 2), G);
    }

    /// @notice sin of a whole degree in 0..180, as 1e18 fixed point.
    function sinDeg(uint256 angleDeg) public pure returns (uint256 value) {
        if (angleDeg > 180) revert AngleOutOfRange();
        uint256 d = angleDeg > 90 ? 180 - angleDeg : angleDeg;
        bytes memory table = _table();
        uint256 off = d * 8;
        for (uint256 i; i < 8; ++i) value = (value << 8) | uint8(table[off + i]);
    }

    function _table() private pure returns (bytes memory) {
        return hex"0000000000000000003e00df062b86b9007bfce847cae06c00b9ef4660d74f5900f7d324ae4d6d750135a3afae9c07be01735c1561fc675f01b0f785aaac855901ee7132ad03a7a4022bc4512f59e9d50268ec18f9bb36ad02a5e3c5355e3c2c02e2a694cbd7e869031f2fcac60402a6035b7aaeaa9b7a0b0397828cdc7109ba03d342b6f84cd912040eb684325fc6580449d951b34712600484a682f4992c3d04bf19821cf4657d04f92dc05b8861310532deb643131a63056c27e4244a699b05a504d267aafc9005dd7111e6a5bf2c0615683c4424c1a9064ce5f44460b4a80683e5e6240021d806ba63c7ee79960506f05b59d3b200000725c8667cd09742075aa6c36041acda078ef25114e1d98a07c2a6fba44b0cce07f5c0badc3d11d008283b929f1b3129085a13933378a898088b44d992adc4a808bbcb8fb66f7b8d08eba3ece5637c3e091aca35feaab91509493abdc45c89e60976f1e524ec96c409a3ec1b8375d22709d025defee4df4409fb9bbcb7fc58030a264a51162d7cb30a502e480b3fef3b0a79445d55c3331e0aa1895cc244c3f30ac8fa226b45ac800aef939af7eaa1a50b1552c3d961bdae0b3a34ab86f912600b5e3671b8e1622e0b815547a1986b9c0ba38e7025f64c9e0bc4df4013d99ef20be5451e576e0a1f0c04bd842f0923770c2345fd5d9990d80c40dc285ba47f5e0c5d7db686cd9bf60c79286c4fe5d9110c93da21677d69eb0cad90c0e8f579c00cc64a49840e43070cde04cda4ee49490cf4be739a9f96550d0a7575bbfffaa00d1f28228b216f4a0d32d4dcd717d7a40d457a1bdc317f590d57166b6297d20e0d67a86bdb55e8ff0d772ed27bc2ab380d85a869574c5d1d0d93140f77a39c460d9f70b8f343e5510daabd6f0257e1bb0db4f95011f7dcbe0dbe238fd5c0df0b0dc63b7757c312330dcd406506c62db90dd331ccc2e2d0fc0dd80f37e86fce780ddbd84559428e320dde8ca98441ceb20de02c2e6b4a2d470de0b6b3a7640000";
    }
}
