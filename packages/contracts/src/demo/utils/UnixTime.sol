// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Unix time and civil UTC date parts.
/// @notice Roski team demo contract. Splits a Unix timestamp into proleptic Gregorian UTC year, month, day,
///         hour, minute and second, and builds a timestamp from those parts. Leap seconds are not applied.
///         Dates before 1970-01-01 and after 9999-12-31 are rejected.
contract UnixTime {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidDate();
    error InvalidTime();
    error BeforeEpoch();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice UTC parts of a timestamp. Hours are 0..23.
    function toDate(uint256 timestamp)
        external
        pure
        returns (uint256 year, uint256 month, uint256 day, uint256 hour, uint256 minute, uint256 second)
    {
        uint256 days_ = timestamp / 86400;
        uint256 sod = timestamp % 86400;
        if (days_ > uint256(type(int256).max)) revert InvalidDate();
        (int256 y, uint256 m, uint256 d) = _civilFromDays(int256(days_));
        if (y < 1970 || y > 9999) revert InvalidDate();
        year = uint256(y);
        month = m;
        day = d;
        hour = sod / 3600;
        minute = (sod % 3600) / 60;
        second = sod % 60;
    }

    /// @notice Unix timestamp for a UTC civil date in 1970..9999.
    function toTimestamp(uint256 year, uint256 month, uint256 day, uint256 hour, uint256 minute, uint256 second)
        external
        pure
        returns (uint256)
    {
        if (year < 1970) revert BeforeEpoch();
        if (year > 9999 || month < 1 || month > 12 || day < 1 || day > _dim(year, month)) revert InvalidDate();
        if (hour > 23 || minute > 59 || second > 59) revert InvalidTime();
        int256 days_ = _daysFromCivil(int256(year), month, day);
        if (days_ < 0) revert BeforeEpoch();
        return uint256(days_) * 86400 + hour * 3600 + minute * 60 + second;
    }

    function _dim(uint256 year, uint256 month) private pure returns (uint256) {
        if (month == 2) return _leap(year) ? 29 : 28;
        if (month == 4 || month == 6 || month == 9 || month == 11) return 30;
        return 31;
    }

    function _leap(uint256 year) private pure returns (bool) {
        return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    }

    function _daysFromCivil(int256 y, uint256 m, uint256 d) private pure returns (int256) {
        y -= m <= 2 ? int256(1) : int256(0);
        int256 era = y / 400;
        uint256 yoe = uint256(y - era * 400);
        uint256 mp = m > 2 ? m - 3 : m + 9;
        uint256 doy = (153 * mp + 2) / 5 + d - 1;
        uint256 doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return era * 146097 + int256(doe) - 719468;
    }

    function _civilFromDays(int256 z) private pure returns (int256 y, uint256 m, uint256 d) {
        z += 719468;
        int256 era = z / 146097;
        uint256 doe = uint256(z - era * 146097);
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        y = int256(yoe) + era * 400;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        d = doy - (153 * mp + 2) / 5 + 1;
        m = mp < 10 ? mp + 3 : mp - 9;
        if (m <= 2) ++y;
    }
}
