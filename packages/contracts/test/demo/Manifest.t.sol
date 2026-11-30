// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {stdJson} from "forge-std/StdJson.sol";

/// Checks the demo manifest: 10 wallets, 50 unique passport names, tiers, and constructor shape.
contract ManifestTest is Test {
    using stdJson for string;

    string internal json;

    function setUp() public {
        json = vm.readFile("script/demo/manifest.json");
    }

    function test_manifest_shape_and_names() public {
        assertEq(json.readUint(".count"), 50);
        assertEq(json.readUint(".walletCount"), 10);
        bytes32[15] memory taken = [
            keccak256("buildpassport"),
            keccak256("validatornames"),
            keccak256("roskigate"),
            keccak256("roski-demo"),
            keccak256("roski-directory"),
            keccak256("euclid-gcd"),
            keccak256("newton-sqrt"),
            keccak256("modexp-square-multiply"),
            keccak256("miller-rabin-u64"),
            keccak256("fibonacci-doubling"),
            keccak256("binomial-coefficient"),
            keccak256("modular-inverse"),
            keccak256("collatz-steps"),
            keccak256("catalan-numbers"),
            keccak256("integer-log2")
        ];
        uint256 maths;
        uint256 physics;
        uint256 utils;
        for (uint256 g; g < 10; ++g) {
            string memory gp = string.concat(".groups[", vm.toString(g), "]");
            assertEq(json.readUint(string.concat(gp, ".walletIndex")), g);
            assertEq(json.readUint(string.concat(gp, ".holderWalletIndex")), (g + 1) % 10);
            uint256 gMath;
            uint256 gPhys;
            uint256 gUtil;
            for (uint256 c; c < 5; ++c) {
                string memory cp = string.concat(gp, ".contracts[", vm.toString(c), "]");
                string memory name = json.readString(string.concat(cp, ".passportName"));
                string memory kind = json.readString(string.concat(cp, ".kind"));
                string memory tier = json.readString(string.concat(cp, ".tier"));
                assertTrue(vm.exists(json.readString(string.concat(cp, ".source"))));
                _assertName(name);
                _notTaken(name, taken);
                _uniqueBefore(name, g * 5 + c);
                string[] memory args = json.readStringArray(string.concat(cp, ".constructorArgs"));
                if (keccak256(bytes(kind)) == keccak256("math")) {
                    ++maths;
                    ++gMath;
                    assertEq(tier, "owner-verified");
                    assertEq(args.length, 0);
                } else if (keccak256(bytes(kind)) == keccak256("physics")) {
                    ++physics;
                    ++gPhys;
                    assertEq(tier, "owner-verified");
                    assertEq(args.length, 0);
                } else {
                    assertEq(kind, "util");
                    ++utils;
                    ++gUtil;
                    assertEq(tier, "self-declared");
                    assertEq(args.length, 1);
                    assertEq(args[0], "address");
                }
            }
            assertEq(gMath, 1);
            assertEq(gPhys, 1);
            assertEq(gUtil, 3);
        }
        assertEq(maths, 10);
        assertEq(physics, 10);
        assertEq(utils, 30);
    }

    function _notTaken(string memory name, bytes32[15] memory taken) private pure {
        bytes32 hash = keccak256(bytes(name));
        for (uint256 t; t < taken.length; ++t) assertTrue(hash != taken[t]);
    }

    function _uniqueBefore(string memory name, uint256 index) private view {
        bytes32 hash = keccak256(bytes(name));
        for (uint256 p; p < index; ++p) {
            string memory prev = json.readString(
                string.concat(
                    ".groups[", vm.toString(p / 5), "].contracts[", vm.toString(p % 5), "].passportName"
                )
            );
            assertTrue(keccak256(bytes(prev)) != hash);
        }
    }

    function _assertName(string memory name) private pure {
        bytes memory b = bytes(name);
        assertTrue(b.length >= 1 && b.length <= 64);
        assertTrue(b[0] != "-");
        assertTrue(b[b.length - 1] != "-");
        for (uint256 i; i < b.length; ++i) {
            bytes1 ch = b[i];
            bool ok = (ch >= "a" && ch <= "z") || (ch >= "0" && ch <= "9") || ch == "-";
            assertTrue(ok);
        }
    }
}
