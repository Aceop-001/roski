// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Crc32} from "../../src/demo/utils/Crc32.sol";
import {Adler32} from "../../src/demo/utils/Adler32.sol";
import {HexCodec} from "../../src/demo/utils/HexCodec.sol";
import {BasisPoints} from "../../src/demo/utils/BasisPoints.sol";
import {WadLerp} from "../../src/demo/utils/WadLerp.sol";
import {BitFlags} from "../../src/demo/utils/BitFlags.sol";
import {UuidFormat} from "../../src/demo/utils/UuidFormat.sol";
import {Semver} from "../../src/demo/utils/Semver.sol";
import {JulianDay} from "../../src/demo/utils/JulianDay.sol";
import {IbanMod97} from "../../src/demo/utils/IbanMod97.sol";
import {Ean13} from "../../src/demo/utils/Ean13.sol";
import {Utf8Validator} from "../../src/demo/utils/Utf8Validator.sol";
import {SafeArithmetic} from "../../src/demo/utils/SafeArithmetic.sol";
import {GrayCode} from "../../src/demo/utils/GrayCode.sol";
import {Soundex} from "../../src/demo/utils/Soundex.sol";
import {UnixTime} from "../../src/demo/utils/UnixTime.sol";

/// Known values plus an independent reference for the remaining fifteen utilities.
contract UtilsDemo2Test is Test {
    uint256 internal constant WAD = 1e18;
    address constant DEPLOYER = address(0xD00D);
    /// Stand-in for the single rehearsal HOLDER, distinct from every deployer burner.
    address constant HOLDER = address(0x2222);

    Crc32 crc;
    Adler32 adler;
    HexCodec hexcodec;
    BasisPoints bps;
    WadLerp lerp;
    BitFlags bits;
    UuidFormat uuid;
    Semver semver;
    JulianDay julian;
    IbanMod97 iban;
    Ean13 ean;
    Utf8Validator utf8;
    SafeArithmetic safe;
    GrayCode gray;
    Soundex soundex;
    UnixTime unix;

    function setUp() public {
        vm.startPrank(DEPLOYER);
        crc = new Crc32(HOLDER);
        adler = new Adler32(HOLDER);
        hexcodec = new HexCodec(HOLDER);
        bps = new BasisPoints(HOLDER);
        lerp = new WadLerp(HOLDER);
        bits = new BitFlags(HOLDER);
        uuid = new UuidFormat(HOLDER);
        semver = new Semver(HOLDER);
        julian = new JulianDay(HOLDER);
        iban = new IbanMod97(HOLDER);
        ean = new Ean13(HOLDER);
        utf8 = new Utf8Validator(HOLDER);
        safe = new SafeArithmetic(HOLDER);
        gray = new GrayCode(HOLDER);
        soundex = new Soundex(HOLDER);
        unix = new UnixTime(HOLDER);
        vm.stopPrank();
    }

    function test_ownerIsHolder() public view {
        assertEq(crc.owner(), HOLDER);
        assertEq(adler.owner(), HOLDER);
        assertEq(hexcodec.owner(), HOLDER);
        assertEq(bps.owner(), HOLDER);
        assertEq(lerp.owner(), HOLDER);
        assertEq(bits.owner(), HOLDER);
        assertEq(uuid.owner(), HOLDER);
        assertEq(semver.owner(), HOLDER);
        assertEq(julian.owner(), HOLDER);
        assertEq(iban.owner(), HOLDER);
        assertEq(ean.owner(), HOLDER);
        assertEq(utf8.owner(), HOLDER);
        assertEq(safe.owner(), HOLDER);
        assertEq(gray.owner(), HOLDER);
        assertEq(soundex.owner(), HOLDER);
        assertTrue(crc.owner() != DEPLOYER);
    }

    function test_rejectZeroOwner() public {
        vm.expectRevert(Crc32.ZeroOwner.selector);
        new Crc32(address(0));
        vm.expectRevert(Adler32.ZeroOwner.selector);
        new Adler32(address(0));
        vm.expectRevert(HexCodec.ZeroOwner.selector);
        new HexCodec(address(0));
        vm.expectRevert(BasisPoints.ZeroOwner.selector);
        new BasisPoints(address(0));
        vm.expectRevert(WadLerp.ZeroOwner.selector);
        new WadLerp(address(0));
        vm.expectRevert(BitFlags.ZeroOwner.selector);
        new BitFlags(address(0));
        vm.expectRevert(UuidFormat.ZeroOwner.selector);
        new UuidFormat(address(0));
        vm.expectRevert(Semver.ZeroOwner.selector);
        new Semver(address(0));
        vm.expectRevert(JulianDay.ZeroOwner.selector);
        new JulianDay(address(0));
        vm.expectRevert(IbanMod97.ZeroOwner.selector);
        new IbanMod97(address(0));
        vm.expectRevert(Ean13.ZeroOwner.selector);
        new Ean13(address(0));
        vm.expectRevert(Utf8Validator.ZeroOwner.selector);
        new Utf8Validator(address(0));
        vm.expectRevert(SafeArithmetic.ZeroOwner.selector);
        new SafeArithmetic(address(0));
        vm.expectRevert(GrayCode.ZeroOwner.selector);
        new GrayCode(address(0));
        vm.expectRevert(Soundex.ZeroOwner.selector);
        new Soundex(address(0));
    }

    function test_crc_known() public view {
        assertEq(crc.crc32(""), 0);
        assertEq(crc.crc32("123456789"), 0xCBF43926);
    }

    function testFuzz_crc_matches_bit_reference(bytes memory data) public view {
        vm.assume(data.length <= 24);
        assertEq(crc.crc32(data), _crcRef(data));
    }

    function test_adler_known() public view {
        assertEq(adler.adler32(""), 1);
        assertEq(adler.adler32("Wikipedia"), 0x11E60398);
        assertEq(adler.adler32("123456789"), 0x091E01DE);
    }

    function testFuzz_adler_matches_blocked_reference(bytes memory data) public view {
        vm.assume(data.length <= 40);
        assertEq(adler.adler32(data), _adlerRef(data));
    }

    function test_hex_known() public view {
        assertEq(hexcodec.encode(""), "");
        assertEq(hexcodec.encode(hex"00ff"), "00ff");
        assertEq(keccak256(hexcodec.decode("00FF")), keccak256(hex"00ff"));
        assertEq(keccak256(hexcodec.decode("")), keccak256(""));
    }

    function test_hex_reverts() public {
        vm.expectRevert(HexCodec.OddLength.selector);
        hexcodec.decode("abc");
        vm.expectRevert(HexCodec.BadHex.selector);
        hexcodec.decode("zz");
    }

    function testFuzz_hex_roundtrip(bytes memory data) public view {
        vm.assume(data.length <= 16);
        string memory text = hexcodec.encode(data);
        assertEq(keccak256(hexcodec.decode(text)), keccak256(data));
        assertEq(_hexNibbles(data), _countHex(bytes(text)));
    }

    function test_bps_known() public view {
        assertEq(bps.take(10_000, 250), 250);
        assertEq(bps.take(100, 10_000), 100);
        assertEq(bps.take(1, 1), 0);
        assertEq(bps.wadShare(1, 2), WAD / 2);
        assertEq(bps.wadShare(3, 2), WAD + WAD / 2);
    }

    function test_bps_reverts() public {
        vm.expectRevert(BasisPoints.BpsTooHigh.selector);
        bps.take(1, 10_001);
        vm.expectRevert(BasisPoints.ZeroDenominator.selector);
        bps.wadShare(1, 0);
    }

    function testFuzz_bps_matches_division(uint256 amount, uint256 fee, uint256 part, uint256 whole) public view {
        amount = bound(amount, 0, 1e30);
        fee = bound(fee, 0, 10_000);
        assertEq(bps.take(amount, fee), amount * fee / 10_000);
        part = bound(part, 0, 1e18);
        whole = bound(whole, 1, 1e24);
        assertEq(bps.wadShare(part, whole), part * WAD / whole);
    }

    function test_lerp_known() public view {
        assertEq(lerp.lerp(10, 20, 0), 10);
        assertEq(lerp.lerp(10, 20, WAD), 20);
        assertEq(lerp.lerp(10, 20, WAD / 2), 15);
        assertEq(lerp.lerp(20, 10, WAD / 2), 15);
        assertEq(lerp.clamp(5, 1, 4), 4);
        assertEq(lerp.clamp(0, 1, 4), 1);
        assertEq(lerp.clamp(3, 1, 4), 3);
    }

    function test_lerp_reverts() public {
        vm.expectRevert(WadLerp.TOutOfRange.selector);
        lerp.lerp(0, 1, WAD + 1);
        vm.expectRevert(WadLerp.EmptyRange.selector);
        lerp.clamp(1, 4, 1);
    }

    function testFuzz_lerp_endpoints(uint256 a, uint256 b, uint256 t) public view {
        a = bound(a, 0, 1e24);
        b = bound(b, 0, 1e24);
        t = bound(t, 0, WAD);
        uint256 got = lerp.lerp(a, b, t);
        assertEq(lerp.lerp(a, b, 0), a);
        assertEq(lerp.lerp(a, b, WAD), b);
        if (b >= a) {
            assertEq(got, a + (b - a) * t / WAD);
            assertGe(got, a);
            assertLe(got, b);
        } else {
            assertEq(got, a - (a - b) * t / WAD);
            assertLe(got, a);
            assertGe(got, b);
        }
    }

    function test_bits_known() public view {
        assertEq(bits.setBit(0, 3), 8);
        assertEq(bits.clearBit(15, 0), 14);
        assertEq(bits.toggleBit(1, 0), 0);
        assertTrue(bits.hasBit(8, 3));
        assertFalse(bits.hasBit(8, 2));
        assertEq(bits.lowestSet(8), 3);
        assertEq(bits.highestSet(8), 3);
        assertEq(bits.highestSet(uint256(1) << 255), 255);
    }

    function test_bits_reverts() public {
        vm.expectRevert(BitFlags.ZeroWord.selector);
        bits.lowestSet(0);
        vm.expectRevert(BitFlags.ZeroWord.selector);
        bits.highestSet(0);
    }

    function testFuzz_bits_roundtrip(uint256 x, uint8 i) public view {
        uint256 set = bits.setBit(x, i);
        assertTrue(bits.hasBit(set, i));
        assertFalse(bits.hasBit(bits.clearBit(set, i), i));
        assertEq(bits.toggleBit(bits.toggleBit(x, i), i), x);
        if (x != 0) {
            uint256 low;
            uint256 y = x;
            while ((y & 1) == 0) {
                y >>= 1;
                ++low;
            }
            assertEq(bits.lowestSet(x), low);
        }
    }

    function test_uuid_known() public view {
        string memory id = "550e8400-e29b-41d4-a716-446655440000";
        assertTrue(uuid.isUuid(id));
        assertEq(uuid.version(id), 4);
        assertTrue(uuid.isRfc4122(id));
        assertTrue(uuid.isUuid("00000000-0000-0000-0000-000000000000"));
        assertEq(uuid.version("00000000-0000-0000-0000-000000000000"), 0);
        assertFalse(uuid.isRfc4122("00000000-0000-0000-0000-000000000000"));
        assertFalse(uuid.isUuid("550e8400e29b41d4a716446655440000"));
    }

    function test_uuid_reverts() public {
        vm.expectRevert(UuidFormat.InvalidUuid.selector);
        uuid.version("not-a-uuid");
    }

    function testFuzz_uuid_version_nibble(uint256 seed) public view {
        bytes memory raw = new bytes(16);
        for (uint256 i; i < 16; ++i) raw[i] = bytes1(uint8(uint256(keccak256(abi.encode(seed, i)))));
        string memory text = _formatUuid(raw);
        assertTrue(uuid.isUuid(text));
        assertEq(uuid.version(text), uint8(raw[6]) >> 4);
    }

    function test_semver_known() public view {
        (uint256 a, uint256 b, uint256 c) = semver.parse("1.2.3");
        assertEq(a, 1);
        assertEq(b, 2);
        assertEq(c, 3);
        assertEq(semver.compare("1.2.3", "1.2.4"), -1);
        assertEq(semver.compare("1.10.0", "1.9.0"), 1);
        assertEq(semver.compare("0.0.0", "0.0.0"), 0);
        assertEq(semver.compare("2.0.0", "1.9.9"), 1);
    }

    function test_semver_reverts() public {
        vm.expectRevert(Semver.InvalidSemver.selector);
        semver.parse("01.2.3");
        vm.expectRevert(Semver.InvalidSemver.selector);
        semver.parse("1.2");
        vm.expectRevert(Semver.InvalidSemver.selector);
        semver.parse("1.2.3-alpha");
    }

    function testFuzz_semver_numeric_order(uint256 a, uint256 b, uint256 c, uint256 d, uint256 e, uint256 f) public view {
        a = bound(a, 0, 20);
        b = bound(b, 0, 20);
        c = bound(c, 0, 20);
        d = bound(d, 0, 20);
        e = bound(e, 0, 20);
        f = bound(f, 0, 20);
        string memory left = string.concat(vm.toString(a), ".", vm.toString(b), ".", vm.toString(c));
        string memory right = string.concat(vm.toString(d), ".", vm.toString(e), ".", vm.toString(f));
        int256 got = semver.compare(left, right);
        int256 ref;
        if (a != d) ref = a < d ? int256(-1) : int256(1);
        else if (b != e) ref = b < e ? int256(-1) : int256(1);
        else if (c != f) ref = c < f ? int256(-1) : int256(1);
        assertEq(got, ref);
    }

    function test_julian_known() public view {
        assertEq(julian.toJdn(1970, 1, 1), 2_440_588);
        assertEq(julian.toJdn(2000, 1, 1), 2_451_545);
        assertEq(julian.toJdn(1, 1, 1), 1_721_426);
    }

    function test_julian_reverts() public {
        vm.expectRevert(JulianDay.InvalidDate.selector);
        julian.toJdn(2023, 2, 29);
        vm.expectRevert(JulianDay.InvalidDate.selector);
        julian.toJdn(0, 1, 1);
    }

    function testFuzz_julian_matches_unix_epoch(uint256 y, uint256 m, uint256 d) public view {
        y = bound(y, 1970, 2500);
        m = bound(m, 1, 12);
        d = bound(d, 1, 28);
        uint256 ts = unix.toTimestamp(y, m, d, 0, 0, 0);
        assertEq(julian.toJdn(y, m, d), ts / 86400 + 2_440_588);
    }

    function test_iban_known() public view {
        assertTrue(iban.isValid("GB82WEST12345698765432"));
        assertTrue(iban.isValid("DE89370400440532013000"));
        assertFalse(iban.isValid("GB82WEST12345698765433"));
        assertFalse(iban.isValid("DE89370400440532013001"));
    }

    function test_iban_reverts() public {
        vm.expectRevert(IbanMod97.BadLength.selector);
        iban.isValid("GB82WEST");
        vm.expectRevert(IbanMod97.BadChar.selector);
        iban.isValid("gb82WEST12345698765432");
    }

    function testFuzz_iban_matches_mod97(uint256 salt) public view {
        string memory sample = salt % 2 == 0 ? "GB82WEST12345698765432" : "DE89370400440532013000";
        assertEq(iban.isValid(sample), _ibanRef(bytes(sample)));
    }

    function test_ean_known() public view {
        assertEq(ean.checkDigit("400638133393"), 1);
        assertTrue(ean.isValid("4006381333931"));
        assertFalse(ean.isValid("4006381333932"));
    }

    function test_ean_reverts() public {
        vm.expectRevert(Ean13.BadLength.selector);
        ean.isValid("123");
        vm.expectRevert(Ean13.NonDigit.selector);
        ean.checkDigit("12345678901a");
    }

    function testFuzz_ean_check_digit(uint256 n) public view {
        n = bound(n, 0, 1e12 - 1);
        bytes memory first = bytes(vm.toString(n));
        bytes memory padded = new bytes(12);
        for (uint256 i; i < 12; ++i) padded[i] = "0";
        // Leading zeros are not produced by vm.toString, so left-pad.
        for (uint256 i; i < first.length && i < 12; ++i) padded[12 - first.length + i] = first[i];
        uint8 digit = ean.checkDigit(string(padded));
        assertEq(digit, _eanRef(padded));
        bytes memory full = new bytes(13);
        for (uint256 i; i < 12; ++i) full[i] = padded[i];
        full[12] = bytes1(uint8(48 + digit));
        assertTrue(ean.isValid(string(full)));
    }

    function test_utf8_known() public view {
        assertTrue(utf8.isValid(""));
        assertEq(utf8.count(""), 0);
        assertEq(utf8.count("hello"), 5);
        assertTrue(utf8.isValid(hex"e282ac"));
        assertEq(utf8.count(hex"e282ac"), 1);
        assertTrue(utf8.isValid(hex"f48fbfbf"));
        assertEq(utf8.count(hex"f48fbfbf"), 1);
        assertFalse(utf8.isValid(hex"c080"));
        assertFalse(utf8.isValid(hex"eda080"));
        assertFalse(utf8.isValid(hex"f4908080"));
        assertFalse(utf8.isValid(hex"e282"));
    }

    function test_utf8_reverts() public {
        vm.expectRevert(Utf8Validator.InvalidUtf8.selector);
        utf8.count(hex"c080");
    }

    function testFuzz_utf8_ascii(bytes memory data) public view {
        vm.assume(data.length <= 32);
        for (uint256 i; i < data.length; ++i) data[i] = bytes1(uint8(uint256(uint8(data[i])) % 128));
        assertTrue(utf8.isValid(data));
        assertEq(utf8.count(data), data.length);
        assertEq(utf8.isValid(data), _utf8Ref(data));
    }

    function test_safe_known() public view {
        assertEq(safe.average(1, 2), 1);
        assertEq(safe.average(5, 5), 5);
        assertEq(safe.average(type(uint256).max, type(uint256).max), type(uint256).max);
        assertEq(safe.ceilDiv(5, 2), 3);
        assertEq(safe.ceilDiv(4, 2), 2);
        assertEq(safe.ceilDiv(0, 5), 0);
        assertEq(safe.mulDiv(type(uint256).max, type(uint256).max, type(uint256).max), type(uint256).max);
        assertEq(safe.mulDiv(50, 50, 8), 312);
    }

    function test_safe_div_reverts() public {
        vm.expectRevert();
        safe.ceilDiv(1, 0);
        vm.expectRevert();
        safe.mulDiv(1, 1, 0);
    }

    function testFuzz_safe_matches_reference(uint256 a, uint256 b, uint256 d) public view {
        assertEq(safe.average(a, b), a / 2 + b / 2 + (a % 2 + b % 2) / 2);
        d = bound(d, 1, type(uint256).max);
        uint256 q = a / d;
        if (a % d != 0) ++q;
        assertEq(safe.ceilDiv(a, d), q);
        a = bound(a, 0, 1e30);
        b = bound(b, 0, 1e30);
        d = bound(d, 1, 1e30);
        assertEq(safe.mulDiv(a, b, d), a * b / d);
    }

    function test_gray_known() public view {
        assertEq(gray.toGray(0), 0);
        assertEq(gray.toGray(1), 1);
        assertEq(gray.toGray(2), 3);
        assertEq(gray.toGray(3), 2);
        assertEq(gray.fromGray(gray.toGray(2)), 2);
    }

    function test_gray_reverts() public {
        vm.expectRevert(GrayCode.BadWidth.selector);
        gray.toGrayBits(0, 0);
        vm.expectRevert(GrayCode.OutOfRange.selector);
        gray.toGrayBits(4, 2);
        vm.expectRevert(GrayCode.BadWidth.selector);
        gray.toGrayBits(0, 257);
    }

    function testFuzz_gray_roundtrip(uint256 n) public view {
        assertEq(gray.fromGray(gray.toGray(n)), n);
        uint256 width = 8;
        n = bound(n, 0, 255);
        uint256 g = gray.toGrayBits(n, width);
        assertLt(g, 256);
        assertEq(g, n ^ (n >> 1));
    }

    function test_soundex_known() public view {
        assertEq(soundex.soundex("Robert"), "R163");
        assertEq(soundex.soundex("Rupert"), "R163");
        assertEq(soundex.soundex("Rubin"), "R150");
        assertEq(soundex.soundex("Ashcraft"), "A261");
        assertEq(soundex.soundex("Ashcroft"), "A261");
        assertEq(soundex.soundex("Tymczak"), "T522");
        assertEq(soundex.soundex("Pfister"), "P236");
        assertEq(soundex.soundex("Honeyman"), "H555");
        assertEq(soundex.soundex("robert"), "R163");
    }

    function test_soundex_reverts() public {
        vm.expectRevert(Soundex.Empty.selector);
        soundex.soundex("");
        vm.expectRevert(Soundex.NonLetter.selector);
        soundex.soundex("Robert1");
    }

    function testFuzz_soundex_matches_reference(uint256 salt) public view {
        bytes memory name = new bytes(6);
        for (uint256 i; i < 6; ++i) name[i] = bytes1(uint8(65 + uint256(keccak256(abi.encode(salt, i))) % 26));
        assertEq(soundex.soundex(string(name)), _soundexRef(name));
    }

    function _crcRef(bytes memory data) private pure returns (uint32 crc_) {
        crc_ = 0xFFFFFFFF;
        for (uint256 i; i < data.length; ++i) {
            uint32 mixed = crc_ ^ uint32(uint8(data[i]));
            for (uint256 b; b < 8; ++b) mixed = (mixed & 1) == 1 ? (mixed >> 1) ^ 0xEDB88320 : mixed >> 1;
            crc_ = mixed;
        }
        crc_ = ~crc_;
    }

    /// @dev Same checksum as the contract, but the new sums are formed before the modulo.
    function _adlerRef(bytes memory data) private pure returns (uint32) {
        uint256 s1 = 1;
        uint256 s2;
        for (uint256 i; i < data.length; ++i) {
            uint256 grown = s1 + uint8(data[i]);
            uint256 mixed = s2 + grown;
            s1 = grown % 65521;
            s2 = mixed % 65521;
        }
        return uint32((s2 << 16) | s1);
    }

    function _hexNibbles(bytes memory data) private pure returns (uint256) {
        return data.length * 2;
    }

    function _countHex(bytes memory text) private pure returns (uint256) {
        return text.length;
    }

    function _formatUuid(bytes memory raw) private pure returns (string memory) {
        bytes memory alphabet = "0123456789abcdef";
        bytes memory out = new bytes(36);
        uint256 k;
        for (uint256 i; i < 16; ++i) {
            if (i == 4 || i == 6 || i == 8 || i == 10) out[k++] = "-";
            out[k++] = alphabet[uint8(raw[i]) >> 4];
            out[k++] = alphabet[uint8(raw[i]) & 0x0f];
        }
        return string(out);
    }

    function _ibanRef(bytes memory b) private pure returns (bool) {
        uint256 n = b.length;
        uint256 acc;
        for (uint256 k; k < n; ++k) {
            bytes1 c = b[(k + 4) % n];
            uint256 v = uint8(c) >= 65 ? uint256(uint8(c) - 55) : uint256(uint8(c) - 48);
            if (v >= 10) {
                acc = (acc * 10 + v / 10) % 97;
                acc = (acc * 10 + v % 10) % 97;
            } else {
                acc = (acc * 10 + v) % 97;
            }
        }
        return acc == 1;
    }

    function _eanRef(bytes memory first12) private pure returns (uint8) {
        uint256 sum;
        for (uint256 i; i < 12; ++i) {
            uint256 digit = uint256(uint8(first12[i]) - 48);
            sum += i % 2 == 0 ? digit : digit * 3;
        }
        return uint8((10 - (sum % 10)) % 10);
    }

    function _utf8Ref(bytes memory data) private pure returns (bool) {
        for (uint256 i; i < data.length; ++i) if (uint8(data[i]) >= 0x80) return false;
        return true;
    }

    function _soundexRef(bytes memory name) private pure returns (string memory) {
        bytes memory out = new bytes(4);
        uint256 produced;
        uint8 prev;
        for (uint256 i; i < name.length; ++i) {
            bytes1 c = name[i];
            uint8 code = _scode(c);
            if (produced == 0) {
                out[0] = c;
                produced = 1;
                prev = code;
                continue;
            }
            if (code == 0) {
                if (c != "H" && c != "W") prev = 0;
                continue;
            }
            if (code != prev) {
                out[produced++] = bytes1(uint8(48 + code));
                prev = code;
                if (produced == 4) break;
            }
        }
        while (produced < 4) out[produced++] = "0";
        return string(out);
    }

    function _scode(bytes1 c) private pure returns (uint8) {
        if (c == "B" || c == "F" || c == "P" || c == "V") return 1;
        if (c == "C" || c == "G" || c == "J" || c == "K" || c == "Q" || c == "S" || c == "X" || c == "Z") return 2;
        if (c == "D" || c == "T") return 3;
        if (c == "L") return 4;
        if (c == "M" || c == "N") return 5;
        if (c == "R") return 6;
        return 0;
    }
}
