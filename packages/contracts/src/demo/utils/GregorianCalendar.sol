// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Proleptic Gregorian leap years and month lengths.
/// @notice Roski team demo contract. A year is a leap year when it is divisible by 4, except centuries,
///         which are leap years only when divisible by 400. Years outside 1..9999 are rejected.
contract GregorianCalendar {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error YearOutOfRange();
    error InvalidMonth();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice True for leap years. 2000 is a leap year, 1900 is not.
    function isLeap(uint256 year) public pure returns (bool) {
        if (year < 1 || year > 9999) revert YearOutOfRange();
        return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    }

    /// @notice Days in a month, accounting for February in a leap year.
    function daysInMonth(uint256 year, uint256 month) public pure returns (uint256) {
        if (month < 1 || month > 12) revert InvalidMonth();
        if (month == 2) return isLeap(year) ? 29 : 28;
        if (month == 4 || month == 6 || month == 9 || month == 11) return 30;
        return 31;
    }

    /// @notice True when year, month and day form a real proleptic Gregorian date in years 1..9999.
    function isValidDate(uint256 year, uint256 month, uint256 day) external pure returns (bool) {
        if (year < 1 || year > 9999 || month < 1 || month > 12) return false;
        return day >= 1 && day <= daysInMonth(year, month);
    }
}
