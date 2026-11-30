// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Julian day number.
/// @notice Roski team demo contract. The proleptic Gregorian Julian day number of a civil date.
///         1970-01-01 is JDN 2440588 and 2000-01-01 is JDN 2451545. Years are 1..9999.
contract JulianDay {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidDate();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice Julian day number of the civil date at noon-independent integer day count.
    function toJdn(uint256 year, uint256 month, uint256 day) external pure returns (uint256) {
        if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > _dim(year, month)) {
            revert InvalidDate();
        }
        int256 y = int256(year);
        int256 m = int256(month);
        int256 a = (14 - m) / 12;
        int256 y2 = y + 4800 - a;
        int256 m2 = m + 12 * a - 3;
        int256 j = int256(day) + (153 * m2 + 2) / 5 + 365 * y2 + y2 / 4 - y2 / 100 + y2 / 400 - 32045;
        return uint256(j);
    }

    function _dim(uint256 year, uint256 month) private pure returns (uint256) {
        if (month == 2) return _leap(year) ? 29 : 28;
        if (month == 4 || month == 6 || month == 9 || month == 11) return 30;
        return 31;
    }

    function _leap(uint256 year) private pure returns (bool) {
        return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    }
}
