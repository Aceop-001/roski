// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title ISO 8601 week date.
/// @notice Roski team demo contract. Week-year, week number (1-53) and weekday (Monday = 1 .. Sunday = 7)
///         for a proleptic Gregorian date in years 1..9999. The week-year is the year of that week's Thursday.
contract IsoWeekDate {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidDate();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice ISO week-year, week (1-53) and weekday (Monday = 1).
    function isoWeek(uint256 year, uint256 month, uint256 day)
        external
        pure
        returns (uint256 weekYear, uint256 week, uint256 weekday)
    {
        _valid(year, month, day);
        int256 z = _daysFromCivil(int256(year), month, day);
        weekday = _weekday(z);
        int256 thursday = z + (4 - int256(weekday));
        (int256 ty,,) = _civilFromDays(thursday);
        if (ty < 1 || ty > 9999) revert InvalidDate();
        int256 jan1 = _daysFromCivil(ty, 1, 1);
        week = uint256((thursday - jan1) / 7 + 1);
        weekYear = uint256(ty);
    }

    function _weekday(int256 z) private pure returns (uint256) {
        int256 r = (z + 3) % 7;
        if (r < 0) r += 7;
        return uint256(r + 1);
    }

    function _valid(uint256 year, uint256 month, uint256 day) private pure {
        if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > _dim(year, month)) {
            revert InvalidDate();
        }
    }

    function _dim(uint256 year, uint256 month) private pure returns (uint256) {
        if (month == 2) return _leap(year) ? 29 : 28;
        if (month == 4 || month == 6 || month == 9 || month == 11) return 30;
        return 31;
    }

    function _leap(uint256 year) private pure returns (bool) {
        return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    }

    /// @dev Howard Hinnant, days since 1970-01-01. Intermediates stay non-negative for year >= 1.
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
