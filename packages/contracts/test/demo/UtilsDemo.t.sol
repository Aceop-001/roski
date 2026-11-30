// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {IsoWeekDate} from "../../src/demo/utils/IsoWeekDate.sol";
import {GregorianCalendar} from "../../src/demo/utils/GregorianCalendar.sol";
import {Luhn} from "../../src/demo/utils/Luhn.sol";
import {Base58} from "../../src/demo/utils/Base58.sol";
import {Popcount} from "../../src/demo/utils/Popcount.sol";
import {ByteReverse} from "../../src/demo/utils/ByteReverse.sol";
import {RomanNumerals} from "../../src/demo/utils/RomanNumerals.sol";
import {Temperature} from "../../src/demo/utils/Temperature.sol";
import {LengthUnits} from "../../src/demo/utils/LengthUnits.sol";
import {MassUnits} from "../../src/demo/utils/MassUnits.sol";
import {BinaryUnits} from "../../src/demo/utils/BinaryUnits.sol";
import {AngleUnits} from "../../src/demo/utils/AngleUnits.sol";
import {IPv4Address} from "../../src/demo/utils/IPv4Address.sol";
import {Eip55} from "../../src/demo/utils/Eip55.sol";
import {UnixTime} from "../../src/demo/utils/UnixTime.sol";

/// Known values plus an independent reference for the first fifteen utilities.
contract UtilsDemoTest is Test {
    uint256 internal constant WAD = 1e18;
    address constant DEPLOYER = address(0xD00D);
    /// Stand-in for the single rehearsal HOLDER, distinct from every deployer burner.
    address constant HOLDER = address(0x1111);

    IsoWeekDate iso;
    GregorianCalendar cal;
    Luhn luhn;
    Base58 b58;
    Popcount pop;
    ByteReverse rev;
    RomanNumerals roman;
    Temperature temp;
    LengthUnits length;
    MassUnits mass;
    BinaryUnits units;
    AngleUnits angle;
    IPv4Address ip;
    Eip55 eip;
    UnixTime unix;

    function setUp() public {
        vm.startPrank(DEPLOYER);
        iso = new IsoWeekDate(HOLDER);
        cal = new GregorianCalendar(HOLDER);
        luhn = new Luhn(HOLDER);
        b58 = new Base58(HOLDER);
        pop = new Popcount(HOLDER);
        rev = new ByteReverse(HOLDER);
        roman = new RomanNumerals(HOLDER);
        temp = new Temperature(HOLDER);
        length = new LengthUnits(HOLDER);
        mass = new MassUnits(HOLDER);
        units = new BinaryUnits(HOLDER);
        angle = new AngleUnits(HOLDER);
        ip = new IPv4Address(HOLDER);
        eip = new Eip55(HOLDER);
        unix = new UnixTime(HOLDER);
        vm.stopPrank();
    }

    function test_utils_ownerIsHolderNotDeployer() public view {
        assertEq(iso.owner(), HOLDER);
        assertEq(cal.owner(), HOLDER);
        assertEq(luhn.owner(), HOLDER);
        assertEq(b58.owner(), HOLDER);
        assertEq(pop.owner(), HOLDER);
        assertEq(rev.owner(), HOLDER);
        assertEq(roman.owner(), HOLDER);
        assertEq(temp.owner(), HOLDER);
        assertEq(length.owner(), HOLDER);
        assertEq(mass.owner(), HOLDER);
        assertEq(units.owner(), HOLDER);
        assertEq(angle.owner(), HOLDER);
        assertEq(ip.owner(), HOLDER);
        assertEq(eip.owner(), HOLDER);
        assertEq(unix.owner(), HOLDER);
        assertTrue(iso.owner() != DEPLOYER);
    }

    function test_utils_rejectZeroOwner() public {
        vm.expectRevert(IsoWeekDate.ZeroOwner.selector);
        new IsoWeekDate(address(0));
        vm.expectRevert(GregorianCalendar.ZeroOwner.selector);
        new GregorianCalendar(address(0));
        vm.expectRevert(Luhn.ZeroOwner.selector);
        new Luhn(address(0));
        vm.expectRevert(Base58.ZeroOwner.selector);
        new Base58(address(0));
        vm.expectRevert(Popcount.ZeroOwner.selector);
        new Popcount(address(0));
        vm.expectRevert(ByteReverse.ZeroOwner.selector);
        new ByteReverse(address(0));
        vm.expectRevert(RomanNumerals.ZeroOwner.selector);
        new RomanNumerals(address(0));
        vm.expectRevert(Temperature.ZeroOwner.selector);
        new Temperature(address(0));
        vm.expectRevert(LengthUnits.ZeroOwner.selector);
        new LengthUnits(address(0));
        vm.expectRevert(MassUnits.ZeroOwner.selector);
        new MassUnits(address(0));
        vm.expectRevert(BinaryUnits.ZeroOwner.selector);
        new BinaryUnits(address(0));
        vm.expectRevert(AngleUnits.ZeroOwner.selector);
        new AngleUnits(address(0));
        vm.expectRevert(IPv4Address.ZeroOwner.selector);
        new IPv4Address(address(0));
        vm.expectRevert(Eip55.ZeroOwner.selector);
        new Eip55(address(0));
        vm.expectRevert(UnixTime.ZeroOwner.selector);
        new UnixTime(address(0));
    }

    function test_iso_known() public view {
        _iso(1970, 1, 1, 1970, 1, 4);
        _iso(2005, 1, 1, 2004, 53, 6);
        _iso(2005, 1, 2, 2004, 53, 7);
        _iso(2005, 1, 3, 2005, 1, 1);
        _iso(2008, 12, 29, 2009, 1, 1);
        _iso(2009, 12, 31, 2009, 53, 4);
        _iso(2010, 1, 1, 2009, 53, 5);
        _iso(2024, 2, 29, 2024, 9, 4);
        _iso(1, 1, 1, 1, 1, 1);
    }

    function test_iso_reverts() public {
        vm.expectRevert(IsoWeekDate.InvalidDate.selector);
        iso.isoWeek(2023, 2, 29);
        vm.expectRevert(IsoWeekDate.InvalidDate.selector);
        iso.isoWeek(0, 1, 1);
    }

    function testFuzz_iso_matches_day_count(uint256 y, uint256 m, uint256 d) public view {
        y = bound(y, 1970, 2200);
        m = bound(m, 1, 12);
        d = bound(d, 1, 28);
        (uint256 wy, uint256 w, uint256 wd) = iso.isoWeek(y, m, d);
        (uint256 rwy, uint256 rw, uint256 rwd) = _isoRef(y, m, d);
        assertEq(wy, rwy);
        assertEq(w, rw);
        assertEq(wd, rwd);
    }

    function test_calendar_known() public view {
        assertTrue(cal.isLeap(2000));
        assertTrue(cal.isLeap(1600));
        assertFalse(cal.isLeap(1900));
        assertTrue(cal.isLeap(2004));
        assertFalse(cal.isLeap(2001));
        assertEq(cal.daysInMonth(2024, 2), 29);
        assertEq(cal.daysInMonth(2023, 2), 28);
        assertEq(cal.daysInMonth(2024, 4), 30);
        assertEq(cal.daysInMonth(2024, 1), 31);
        assertTrue(cal.isValidDate(2024, 2, 29));
        assertFalse(cal.isValidDate(2023, 2, 29));
        assertFalse(cal.isValidDate(2024, 13, 1));
    }

    function test_calendar_reverts() public {
        vm.expectRevert(GregorianCalendar.YearOutOfRange.selector);
        cal.isLeap(0);
        vm.expectRevert(GregorianCalendar.InvalidMonth.selector);
        cal.daysInMonth(2024, 0);
    }

    function testFuzz_calendar_matches_rule(uint256 year) public view {
        year = bound(year, 1, 9999);
        bool leap = (year % 4 == 0) && (year % 100 != 0 || year % 400 == 0);
        assertEq(cal.isLeap(year), leap);
        assertEq(cal.daysInMonth(year, 2), leap ? 29 : 28);
    }

    function test_luhn_known() public view {
        assertTrue(luhn.isValid("79927398713"));
        assertFalse(luhn.isValid("79927398714"));
        assertEq(luhn.checkDigit("7992739871"), 3);
        assertTrue(luhn.isValid("0"));
        assertFalse(luhn.isValid("1"));
    }

    function test_luhn_reverts() public {
        vm.expectRevert(Luhn.Empty.selector);
        luhn.isValid("");
        vm.expectRevert(Luhn.NonDigit.selector);
        luhn.isValid("12a");
    }

    function testFuzz_luhn_check_digit_validates(uint256 n) public view {
        n = bound(n, 0, 1e12);
        string memory payload = vm.toString(n);
        uint8 digit = luhn.checkDigit(payload);
        string memory full = string.concat(payload, vm.toString(digit));
        assertTrue(luhn.isValid(full));
        assertEq(_luhnRef(bytes(full)) % 10, 0);
    }

    function test_base58_known() public view {
        assertEq(b58.encode(0), "1");
        assertEq(b58.decode("1"), 0);
        assertEq(b58.encode(58), "21");
        assertEq(b58.decode("21"), 58);
        assertTrue(b58.isBase58("1"));
        assertFalse(b58.isBase58("0"));
        assertFalse(b58.isBase58(""));
        assertEq(b58.indexOf("2"), 1);
    }

    function test_base58_reverts() public {
        vm.expectRevert(Base58.Empty.selector);
        b58.decode("");
        vm.expectRevert(Base58.InvalidCharacter.selector);
        b58.decode("0");
        vm.expectRevert(Base58.InvalidCharacter.selector);
        b58.indexOf("0");
    }

    function testFuzz_base58_roundtrip(uint256 n) public view {
        string memory text = b58.encode(n);
        assertEq(b58.decode(text), n);
        assertEq(_b58Ref(bytes(text)), n);
        assertTrue(b58.isBase58(text));
    }

    function test_popcount_known() public view {
        assertEq(pop.popcount(0), 0);
        assertEq(pop.popcount(1), 1);
        assertEq(pop.popcount(0xff), 8);
        assertEq(pop.popcount(type(uint256).max), 256);
        assertEq(pop.trailingZeros(1), 0);
        assertEq(pop.trailingZeros(8), 3);
        assertEq(pop.hammingDistance(0, 7), 3);
        assertTrue(pop.oddParity(1));
        assertFalse(pop.oddParity(3));
    }

    function test_popcount_reverts() public {
        vm.expectRevert(Popcount.ZeroWord.selector);
        pop.trailingZeros(0);
    }

    function testFuzz_popcount_matches_kernighan(uint256 x) public view {
        assertEq(pop.popcount(x), _kernighan(x));
        if (x != 0) {
            uint256 t;
            uint256 y = x;
            while ((y & 1) == 0) {
                y >>= 1;
                ++t;
            }
            assertEq(pop.trailingZeros(x), t);
        }
    }

    function test_reverse_known() public view {
        assertEq(rev.reverse(0x01), uint256(0x01) << 248);
        assertEq(rev.reverse(0x0102), uint256(0x0201) << 240);
        assertEq(rev.reverseWidth(0x010203, 3), 0x030201);
        assertEq(rev.reverseBytes(hex"010203"), hex"030201");
        assertEq(rev.reverseBytes(""), "");
        assertEq(rev.reverse(rev.reverse(0x1234)), 0x1234);
    }

    function test_reverse_reverts() public {
        vm.expectRevert(ByteReverse.InvalidWidth.selector);
        rev.reverseWidth(1, 0);
        vm.expectRevert(ByteReverse.InvalidWidth.selector);
        rev.reverseWidth(1, 33);
    }

    function testFuzz_reverse_matches_byte_loop(uint256 x) public view {
        assertEq(rev.reverse(x), _reverseRef(x, 32));
        assertEq(rev.reverse(rev.reverse(x)), x);
    }

    function test_roman_known() public view {
        assertEq(roman.toRoman(1), "I");
        assertEq(roman.toRoman(4), "IV");
        assertEq(roman.toRoman(9), "IX");
        assertEq(roman.toRoman(1990), "MCMXC");
        assertEq(roman.toRoman(2024), "MMXXIV");
        assertEq(roman.toRoman(3999), "MMMCMXCIX");
        assertEq(roman.fromRoman("MCMXC"), 1990);
        assertEq(roman.fromRoman("XLII"), 42);
    }

    function test_roman_reverts() public {
        vm.expectRevert(RomanNumerals.OutOfRange.selector);
        roman.toRoman(0);
        vm.expectRevert(RomanNumerals.OutOfRange.selector);
        roman.toRoman(4000);
        vm.expectRevert(RomanNumerals.InvalidRoman.selector);
        roman.fromRoman("IIII");
        vm.expectRevert(RomanNumerals.InvalidRoman.selector);
        roman.fromRoman("");
    }

    function testFuzz_roman_roundtrip(uint256 n) public view {
        n = bound(n, 1, 3999);
        string memory text = roman.toRoman(n);
        assertEq(roman.fromRoman(text), n);
        assertEq(_romanRef(bytes(text)), n);
    }

    function test_temperature_known() public view {
        assertEq(temp.toKelvin(0), 273_150_000_000_000_000_000);
        assertEq(temp.toCelsius(273_150_000_000_000_000_000), 0);
        assertEq(temp.toFahrenheit(0), 32 * int256(WAD));
        assertEq(temp.toFahrenheit(int256(100 * WAD)), int256(212 * WAD));
        assertEq(temp.toFahrenheit(-int256(40 * WAD)), -int256(40 * WAD));
        assertEq(temp.toKelvin(-273_150_000_000_000_000_000), 0);
        assertEq(temp.toCelsiusFromFahrenheit(int256(32 * WAD)), 0);
    }

    function test_temperature_reverts() public {
        vm.expectRevert(Temperature.BelowAbsoluteZero.selector);
        temp.toKelvin(-273_150_000_000_000_000_000 - 1);
    }

    function testFuzz_temperature_kelvin_offset(int256 c) public view {
        c = bound(c, -273_150_000_000_000_000_000, int256(1e6 * WAD));
        assertEq(temp.toKelvin(c), uint256(c + 273_150_000_000_000_000_000));
        assertEq(temp.toCelsius(temp.toKelvin(c)), c);
        int256 f = c * 9 / 5 + int256(32 * WAD);
        assertEq(temp.toFahrenheit(c), f);
    }

    function test_length_known() public view {
        assertEq(length.metresFromMillimetres(1000 * WAD), WAD);
        assertEq(length.millimetresFromMetres(WAD), 1000 * WAD);
        assertEq(length.metresFromInches(WAD), 254 * WAD / 10_000);
        assertEq(length.metresFromFeet(WAD), 3048 * WAD / 10_000);
        assertEq(length.inchesFromMetres(254 * WAD / 10_000), WAD);
    }

    function test_length_reverts() public {
        vm.expectRevert(LengthUnits.Overflow.selector);
        length.millimetresFromMetres(type(uint256).max);
    }

    function testFuzz_length_factors(uint256 metres) public view {
        metres = bound(metres, 0, 1e30);
        uint256 inchesWad = metres * 10_000 / 254;
        assertEq(length.inchesFromMetres(metres), inchesWad);
        assertEq(length.metresFromInches(inchesWad), inchesWad * 254 / 10_000);
        assertEq(length.metresFromFeet(metres), metres * 3048 / 10_000);
    }

    function test_mass_known() public view {
        assertEq(mass.gramsFromKilograms(WAD), 1000 * WAD);
        assertEq(mass.kilogramsFromGrams(1000 * WAD), WAD);
        assertEq(mass.kilogramsFromPounds(WAD), 45_359_237 * WAD / 100_000_000);
        assertEq(mass.poundsFromKilograms(45_359_237 * WAD / 100_000_000), 45_359_237 * WAD / 100_000_000 * 100_000_000 / 45_359_237);
    }

    function test_mass_reverts() public {
        vm.expectRevert(MassUnits.Overflow.selector);
        mass.gramsFromKilograms(type(uint256).max);
    }

    function testFuzz_mass_pound_factor(uint256 pounds) public view {
        pounds = bound(pounds, 0, 1e24);
        assertEq(mass.kilogramsFromPounds(pounds), pounds * 45_359_237 / 100_000_000);
    }

    function test_binary_known() public view {
        assertEq(units.toBytes(1, 0), 1);
        assertEq(units.toBytes(1, 1), 1024);
        assertEq(units.toBytes(2, 2), 2 * 1024 * 1024);
        assertEq(units.fromBytes(4096, 1), 4);
    }

    function test_binary_reverts() public {
        vm.expectRevert(BinaryUnits.UnitTooLarge.selector);
        units.toBytes(1, 7);
        vm.expectRevert(BinaryUnits.NotAligned.selector);
        units.fromBytes(1000, 1);
        vm.expectRevert(BinaryUnits.Overflow.selector);
        units.toBytes(type(uint256).max, 1);
    }

    function testFuzz_binary_shift(uint256 amount, uint8 unit) public view {
        unit = uint8(bound(unit, 0, 6));
        uint256 bits = uint256(unit) * 10;
        amount = bound(amount, 0, type(uint256).max >> bits);
        assertEq(units.toBytes(amount, unit), amount << bits);
        assertEq(units.fromBytes(amount << bits, unit), amount);
    }

    function test_angle_known() public view {
        assertEq(angle.radiansFromDegrees(0), 0);
        assertEq(angle.radiansFromDegrees(180 * WAD), angle.PI());
        assertEq(angle.radiansFromDegrees(360 * WAD), 2 * angle.PI());
        assertEq(angle.degreesFromRadians(angle.PI()), 180 * WAD);
    }

    function testFuzz_angle_roundtrip_halves(uint256 turns) public view {
        turns = bound(turns, 0, 1000);
        uint256 deg = turns * 180 * WAD;
        uint256 rad = angle.radiansFromDegrees(deg);
        assertEq(rad, turns * angle.PI());
        assertEq(angle.degreesFromRadians(rad), deg);
    }

    function test_ipv4_known() public view {
        assertEq(ip.pack(192, 168, 0, 1), 0xc0a80001);
        assertEq(ip.parse("192.168.0.1"), 0xc0a80001);
        assertEq(ip.parse("0.0.0.0"), 0);
        assertEq(ip.parse("255.255.255.255"), type(uint32).max);
        assertEq(ip.toString(0xc0a80001), "192.168.0.1");
        assertEq(ip.toString(0), "0.0.0.0");
        (uint8 a, uint8 b, uint8 c, uint8 d) = ip.unpack(0xc0a80001);
        assertEq(a, 192);
        assertEq(b, 168);
        assertEq(c, 0);
        assertEq(d, 1);
    }

    function test_ipv4_reverts() public {
        vm.expectRevert(IPv4Address.InvalidIPv4.selector);
        ip.parse("01.2.3.4");
        vm.expectRevert(IPv4Address.InvalidIPv4.selector);
        ip.parse("256.0.0.1");
        vm.expectRevert(IPv4Address.InvalidIPv4.selector);
        ip.parse("1.2.3");
        vm.expectRevert(IPv4Address.InvalidIPv4.selector);
        ip.parse("1.2.3.4.5");
    }

    function testFuzz_ipv4_roundtrip(uint8 a, uint8 b, uint8 c, uint8 d) public view {
        uint32 packed = ip.pack(a, b, c, d);
        assertEq(ip.parse(ip.toString(packed)), packed);
        assertEq(_ipRef(a, b, c, d), packed);
    }

    function test_eip55_known() public view {
        assertEq(eip.toChecksum(0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed), "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed");
        assertEq(eip.toChecksum(0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359), "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359");
        assertEq(eip.toChecksum(0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB), "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB");
        assertEq(eip.toChecksum(0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb), "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb");
        assertTrue(eip.isChecksummed("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed"));
        assertFalse(eip.isChecksummed("0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed"));
    }

    function test_eip55_reverts() public {
        vm.expectRevert(Eip55.BadLength.selector);
        eip.parse("0x1234");
        vm.expectRevert(Eip55.BadHex.selector);
        eip.parse("0xzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz");
    }

    function testFuzz_eip55_checksum_detects_case(uint160 raw) public view {
        address account = address(raw);
        string memory sum = eip.toChecksum(account);
        assertTrue(eip.isChecksummed(sum));
        assertEq(eip.parse(sum), account);
        bytes memory bad = bytes(sum);
        // Flip the case of the first hex letter, if there is one, and the checksum must fail.
        for (uint256 i = 2; i < bad.length; ++i) {
            bytes1 c = bad[i];
            if (c >= "a" && c <= "f") {
                bad[i] = bytes1(uint8(c) - 32);
                assertFalse(eip.isChecksummed(string(bad)));
                return;
            }
            if (c >= "A" && c <= "F") {
                bad[i] = bytes1(uint8(c) + 32);
                assertFalse(eip.isChecksummed(string(bad)));
                return;
            }
        }
    }

    function test_unix_known() public view {
        (uint256 y, uint256 m, uint256 d, uint256 h, uint256 min, uint256 s) = unix.toDate(0);
        assertEq(y, 1970);
        assertEq(m, 1);
        assertEq(d, 1);
        assertEq(h, 0);
        assertEq(min, 0);
        assertEq(s, 0);
        assertEq(unix.toTimestamp(2024, 1, 1, 0, 0, 0), 1_704_067_200);
        assertEq(unix.toTimestamp(2024, 2, 29, 0, 0, 0), 1_709_164_800);
        assertEq(unix.toTimestamp(2000, 1, 1, 0, 0, 0), 946_684_800);
        (y, m, d, h, min, s) = unix.toDate(1_704_067_200 + 3661);
        assertEq(y, 2024);
        assertEq(m, 1);
        assertEq(d, 1);
        assertEq(h, 1);
        assertEq(min, 1);
        assertEq(s, 1);
    }

    function test_unix_reverts() public {
        vm.expectRevert(UnixTime.BeforeEpoch.selector);
        unix.toTimestamp(1969, 12, 31, 0, 0, 0);
        vm.expectRevert(UnixTime.InvalidDate.selector);
        unix.toTimestamp(2023, 2, 29, 0, 0, 0);
        vm.expectRevert(UnixTime.InvalidTime.selector);
        unix.toTimestamp(2024, 1, 1, 24, 0, 0);
    }

    function testFuzz_unix_matches_day_count(uint256 y, uint256 m, uint256 d, uint256 h, uint256 min, uint256 s) public view {
        y = bound(y, 1970, 2400);
        m = bound(m, 1, 12);
        d = bound(d, 1, 28);
        h = bound(h, 0, 23);
        min = bound(min, 0, 59);
        s = bound(s, 0, 59);
        uint256 ts = unix.toTimestamp(y, m, d, h, min, s);
        uint256 ref = _daysSince1970(y, m, d) * 86400 + h * 3600 + min * 60 + s;
        assertEq(ts, ref);
        (uint256 yy, uint256 mm, uint256 dd, uint256 hh, uint256 mi, uint256 ss) = unix.toDate(ts);
        assertEq(yy, y);
        assertEq(mm, m);
        assertEq(dd, d);
        assertEq(hh, h);
        assertEq(mi, min);
        assertEq(ss, s);
    }

    function _iso(uint256 y, uint256 m, uint256 d, uint256 wy, uint256 w, uint256 wd) private view {
        (uint256 gwy, uint256 gw, uint256 gwd) = iso.isoWeek(y, m, d);
        assertEq(gwy, wy);
        assertEq(gw, w);
        assertEq(gwd, wd);
    }

    function _leap(uint256 year) private pure returns (bool) {
        return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    }

    function _daysSince1970(uint256 y, uint256 m, uint256 d) private pure returns (uint256 days_) {
        for (uint256 yy = 1970; yy < y; ++yy) days_ += _leap(yy) ? 366 : 365;
        uint8[12] memory md = [uint8(31), 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        for (uint256 mm = 1; mm < m; ++mm) {
            days_ += md[mm - 1];
            if (mm == 2 && _leap(y)) days_ += 1;
        }
        days_ += d - 1;
    }

    function _isoRef(uint256 y, uint256 m, uint256 d) private pure returns (uint256 wy, uint256 w, uint256 wd) {
        uint256 days_ = _daysSince1970(y, m, d);
        wd = (days_ + 3) % 7 + 1;
        int256 thursday = int256(days_) + 4 - int256(wd);
        uint256 tdays = uint256(thursday);
        uint256 ty = 1970;
        while (true) {
            uint256 diy = _leap(ty) ? 366 : 365;
            if (tdays < diy) break;
            tdays -= diy;
            ++ty;
        }
        wy = ty;
        w = tdays / 7 + 1;
    }

    function _luhnRef(bytes memory b) private pure returns (uint256 sum) {
        uint256 alt;
        for (uint256 i = b.length; i > 0; --i) {
            uint256 digit = uint256(uint8(b[i - 1]) - 48);
            if (alt % 2 == 1) {
                digit *= 2;
                if (digit > 9) digit -= 9;
            }
            sum += digit;
            ++alt;
        }
    }

    function _b58Ref(bytes memory text) private pure returns (uint256 acc) {
        bytes memory alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
        for (uint256 i; i < text.length; ++i) {
            uint256 digit;
            for (uint256 j; j < 58; ++j) {
                if (alphabet[j] == text[i]) {
                    digit = j;
                    break;
                }
            }
            acc = acc * 58 + digit;
        }
    }

    function _kernighan(uint256 x) private pure returns (uint256 n) {
        while (x != 0) {
            x &= x - 1;
            ++n;
        }
    }

    function _reverseRef(uint256 x, uint256 width) private pure returns (uint256 r) {
        for (uint256 i; i < width; ++i) {
            r = (r * 256) + (x & 0xff);
            x /= 256;
        }
    }

    function _romanRef(bytes memory b) private pure returns (uint256 total) {
        for (uint256 i; i < b.length; ++i) {
            uint256 v = _rval(b[i]);
            if (i + 1 < b.length && _rval(b[i + 1]) > v) {
                total += _rval(b[i + 1]) - v;
                ++i;
            } else {
                total += v;
            }
        }
    }

    function _rval(bytes1 c) private pure returns (uint256) {
        if (c == "I") return 1;
        if (c == "V") return 5;
        if (c == "X") return 10;
        if (c == "L") return 50;
        if (c == "C") return 100;
        if (c == "D") return 500;
        return 1000;
    }

    function _ipRef(uint8 a, uint8 b, uint8 c, uint8 d) private pure returns (uint32) {
        return uint32(a) * 16777216 + uint32(b) * 65536 + uint32(c) * 256 + uint32(d);
    }
}
