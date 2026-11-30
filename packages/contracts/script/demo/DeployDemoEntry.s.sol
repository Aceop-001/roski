// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {stdJson} from "forge-std/StdJson.sol";
import {BuildPassport} from "../../src/BuildPassport.sol";
import {FermatsLittleTheorem} from "../../src/demo/math/FermatsLittleTheorem.sol";
import {SuvatDisplacement} from "../../src/demo/physics/SuvatDisplacement.sol";
import {IsoWeekDate} from "../../src/demo/utils/IsoWeekDate.sol";
import {GregorianCalendar} from "../../src/demo/utils/GregorianCalendar.sol";
import {Luhn} from "../../src/demo/utils/Luhn.sol";
import {WilsonsTheorem} from "../../src/demo/math/WilsonsTheorem.sol";
import {SuvatSpeed} from "../../src/demo/physics/SuvatSpeed.sol";
import {Base58} from "../../src/demo/utils/Base58.sol";
import {Popcount} from "../../src/demo/utils/Popcount.sol";
import {ByteReverse} from "../../src/demo/utils/ByteReverse.sol";
import {EulersTotient} from "../../src/demo/math/EulersTotient.sol";
import {NewtonGravitation} from "../../src/demo/physics/NewtonGravitation.sol";
import {RomanNumerals} from "../../src/demo/utils/RomanNumerals.sol";
import {Temperature} from "../../src/demo/utils/Temperature.sol";
import {LengthUnits} from "../../src/demo/utils/LengthUnits.sol";
import {ChineseRemainder} from "../../src/demo/math/ChineseRemainder.sol";
import {OhmsLaw} from "../../src/demo/physics/OhmsLaw.sol";
import {MassUnits} from "../../src/demo/utils/MassUnits.sol";
import {BinaryUnits} from "../../src/demo/utils/BinaryUnits.sol";
import {AngleUnits} from "../../src/demo/utils/AngleUnits.sol";
import {PythagoreanTriple} from "../../src/demo/math/PythagoreanTriple.sol";
import {HookesLaw} from "../../src/demo/physics/HookesLaw.sol";
import {IPv4Address} from "../../src/demo/utils/IPv4Address.sol";
import {Eip55} from "../../src/demo/utils/Eip55.sol";
import {UnixTime} from "../../src/demo/utils/UnixTime.sol";
import {LagrangeFourSquare} from "../../src/demo/math/LagrangeFourSquare.sol";
import {IdealGas} from "../../src/demo/physics/IdealGas.sol";
import {Crc32} from "../../src/demo/utils/Crc32.sol";
import {Adler32} from "../../src/demo/utils/Adler32.sol";
import {HexCodec} from "../../src/demo/utils/HexCodec.sol";
import {BezoutCoefficients} from "../../src/demo/math/BezoutCoefficients.sol";
import {ElasticCollision} from "../../src/demo/physics/ElasticCollision.sol";
import {BasisPoints} from "../../src/demo/utils/BasisPoints.sol";
import {WadLerp} from "../../src/demo/utils/WadLerp.sol";
import {BitFlags} from "../../src/demo/utils/BitFlags.sol";
import {PicksTheorem} from "../../src/demo/math/PicksTheorem.sol";
import {KeplersThirdLaw} from "../../src/demo/physics/KeplersThirdLaw.sol";
import {UuidFormat} from "../../src/demo/utils/UuidFormat.sol";
import {Semver} from "../../src/demo/utils/Semver.sol";
import {JulianDay} from "../../src/demo/utils/JulianDay.sol";
import {GoldbachPair} from "../../src/demo/math/GoldbachPair.sol";
import {MassEnergy} from "../../src/demo/physics/MassEnergy.sol";
import {IbanMod97} from "../../src/demo/utils/IbanMod97.sol";
import {Ean13} from "../../src/demo/utils/Ean13.sol";
import {Utf8Validator} from "../../src/demo/utils/Utf8Validator.sol";
import {AmGmMeans} from "../../src/demo/math/AmGmMeans.sol";
import {ProjectileRange} from "../../src/demo/physics/ProjectileRange.sol";
import {SafeArithmetic} from "../../src/demo/utils/SafeArithmetic.sol";
import {GrayCode} from "../../src/demo/utils/GrayCode.sol";
import {Soundex} from "../../src/demo/utils/Soundex.sol";

/// @title Deploy one Roski team-demo contract and claim its passport.
/// @notice Roski team demo script. One burner and one manifest entry per run.
///         Modelled on script/DeployAlgorithm.s.sol. Refuses chain 1990 unless
///         ROSKI_MAINNET_APPROVED is set. Private keys are read from the environment and are never logged.
///
/// @dev commitHash is the git commit that contains the contract source, encoded as bytes32.
///      `git rev-parse HEAD` is a 20-byte SHA-1. It is left-aligned in the bytes32, which is
///      Solidity `bytes32(bytes20(sha))`: the SHA-1 occupies the high 20 bytes and the low 12 bytes
///      are zero. The driver sets COMMIT_HASH that way from HEAD at the start of the rehearsal.
///      A log committed afterwards does not change the hash already used on chain.
///
/// Env: PASSPORT_ADDRESS, BURNER_KEY, HOLDER_ADDRESS, COMMIT_HASH, WALLET_INDEX (0-9), ENTRY_INDEX (0-4).
/// WALLET_INDEX=0 ENTRY_INDEX=0 forge script script/demo/DeployDemoEntry.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
contract DeployDemoEntry is Script {
    using stdJson for string;

    uint256 internal constant QIE_MAINNET = 1990;
    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );

    error PassportPaused();
    error NameAlreadyTaken(string name);
    error TierMismatch(string name, bool ownerVerified, bool expectedVerified);
    error UnknownContract(string name);
    error BadIndex();
    error HolderRequired();

    struct Entry {
        string contractName;
        string passportName;
        string tier;
        bool needsHolder;
    }

    function run() external {
        if (block.chainid == QIE_MAINNET) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploys need explicit owner approval");
        }

        uint256 wallet = vm.envUint("WALLET_INDEX");
        uint256 slot = vm.envUint("ENTRY_INDEX");
        if (wallet > 9 || slot > 4) revert BadIndex();

        BuildPassport passport = BuildPassport(vm.envAddress("PASSPORT_ADDRESS"));
        address holder = vm.envAddress("HOLDER_ADDRESS");
        bytes32 commitHash = vm.envBytes32("COMMIT_HASH");
        uint256 pk = vm.envUint("BURNER_KEY");
        address me = vm.addr(pk);

        Entry memory entry = _load(wallet, slot);
        if (entry.needsHolder && holder == address(0)) revert HolderRequired();

        if (passport.paused()) revert PassportPaused();
        if (passport.nameOwner(keccak256(bytes(entry.passportName))) != 0) revert NameAlreadyTaken(entry.passportName);

        bool expectVerified = keccak256(bytes(entry.tier)) == keccak256("owner-verified");
        if (!expectVerified && keccak256(bytes(entry.tier)) != keccak256("self-declared")) {
            revert TierMismatch(entry.passportName, false, false);
        }

        uint256 deadline = block.timestamp + 1 hours;
        vm.startBroadcast(pk);
        address deployed = _deploy(entry.contractName, holder);
        bytes memory signature = _sign(pk, passport, deployed, me, entry.passportName, commitHash, deadline);
        passport.claim(deployed, entry.passportName, commitHash, deadline, signature);
        vm.stopBroadcast();

        (bool claimed,,,, bool ownerVerified,,) = passport.resolve(deployed);
        if (!claimed || ownerVerified != expectVerified) {
            revert TierMismatch(entry.passportName, ownerVerified, expectVerified);
        }

        console2.log("RESULT");
        console2.log("wallet", wallet);
        console2.log("entry", slot);
        console2.log("contract", entry.contractName);
        console2.log("name", entry.passportName);
        console2.log("expected", entry.tier);
        console2.log("ownerVerified", ownerVerified ? uint256(1) : uint256(0));
        console2.log("claimant", me);
        console2.log("deployed", deployed);
    }

    function _load(uint256 wallet, uint256 slot) internal view returns (Entry memory entry) {
        string memory json = vm.readFile("script/demo/manifest.json");
        string memory base = string.concat(
            ".groups[", vm.toString(wallet), "].contracts[", vm.toString(slot), "]"
        );
        entry.contractName = json.readString(string.concat(base, ".contract"));
        entry.passportName = json.readString(string.concat(base, ".passportName"));
        entry.tier = json.readString(string.concat(base, ".tier"));
        uint256 recordedWallet = json.readUint(string.concat(".groups[", vm.toString(wallet), "].walletIndex"));
        if (recordedWallet != wallet) revert BadIndex();
        string[] memory args = json.readStringArray(string.concat(base, ".constructorArgs"));
        if (args.length == 0) {
            entry.needsHolder = false;
        } else if (args.length == 1 && keccak256(bytes(args[0])) == keccak256("HOLDER")) {
            entry.needsHolder = true;
        } else {
            revert UnknownContract(entry.contractName);
        }
    }

    function _sign(
        uint256 pk,
        BuildPassport passport,
        address deployed,
        address me,
        string memory name,
        bytes32 commitHash,
        uint256 deadline
    ) internal view returns (bytes memory) {
        bytes32 domain = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"),
            keccak256("1"),
            block.chainid,
            address(passport)
        ));
        bytes32 structHash = keccak256(abi.encode(
            CLAIM_TYPEHASH,
            deployed,
            me,
            keccak256(bytes(name)),
            commitHash,
            passport.nonces(me),
            deadline
        ));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", domain, structHash)));
        return abi.encodePacked(r, s, v);
    }

    function _deploy(string memory contractName, address holder) internal returns (address) {
        bytes32 id = keccak256(bytes(contractName));
        if (id == keccak256("FermatsLittleTheorem")) return address(new FermatsLittleTheorem());
        if (id == keccak256("SuvatDisplacement")) return address(new SuvatDisplacement());
        if (id == keccak256("IsoWeekDate")) return address(new IsoWeekDate(holder));
        if (id == keccak256("GregorianCalendar")) return address(new GregorianCalendar(holder));
        if (id == keccak256("Luhn")) return address(new Luhn(holder));
        if (id == keccak256("WilsonsTheorem")) return address(new WilsonsTheorem());
        if (id == keccak256("SuvatSpeed")) return address(new SuvatSpeed());
        if (id == keccak256("Base58")) return address(new Base58(holder));
        if (id == keccak256("Popcount")) return address(new Popcount(holder));
        if (id == keccak256("ByteReverse")) return address(new ByteReverse(holder));
        if (id == keccak256("EulersTotient")) return address(new EulersTotient());
        if (id == keccak256("NewtonGravitation")) return address(new NewtonGravitation());
        if (id == keccak256("RomanNumerals")) return address(new RomanNumerals(holder));
        if (id == keccak256("Temperature")) return address(new Temperature(holder));
        if (id == keccak256("LengthUnits")) return address(new LengthUnits(holder));
        if (id == keccak256("ChineseRemainder")) return address(new ChineseRemainder());
        if (id == keccak256("OhmsLaw")) return address(new OhmsLaw());
        if (id == keccak256("MassUnits")) return address(new MassUnits(holder));
        if (id == keccak256("BinaryUnits")) return address(new BinaryUnits(holder));
        if (id == keccak256("AngleUnits")) return address(new AngleUnits(holder));
        if (id == keccak256("PythagoreanTriple")) return address(new PythagoreanTriple());
        if (id == keccak256("HookesLaw")) return address(new HookesLaw());
        if (id == keccak256("IPv4Address")) return address(new IPv4Address(holder));
        if (id == keccak256("Eip55")) return address(new Eip55(holder));
        if (id == keccak256("UnixTime")) return address(new UnixTime(holder));
        if (id == keccak256("LagrangeFourSquare")) return address(new LagrangeFourSquare());
        if (id == keccak256("IdealGas")) return address(new IdealGas());
        if (id == keccak256("Crc32")) return address(new Crc32(holder));
        if (id == keccak256("Adler32")) return address(new Adler32(holder));
        if (id == keccak256("HexCodec")) return address(new HexCodec(holder));
        if (id == keccak256("BezoutCoefficients")) return address(new BezoutCoefficients());
        if (id == keccak256("ElasticCollision")) return address(new ElasticCollision());
        if (id == keccak256("BasisPoints")) return address(new BasisPoints(holder));
        if (id == keccak256("WadLerp")) return address(new WadLerp(holder));
        if (id == keccak256("BitFlags")) return address(new BitFlags(holder));
        if (id == keccak256("PicksTheorem")) return address(new PicksTheorem());
        if (id == keccak256("KeplersThirdLaw")) return address(new KeplersThirdLaw());
        if (id == keccak256("UuidFormat")) return address(new UuidFormat(holder));
        if (id == keccak256("Semver")) return address(new Semver(holder));
        if (id == keccak256("JulianDay")) return address(new JulianDay(holder));
        if (id == keccak256("GoldbachPair")) return address(new GoldbachPair());
        if (id == keccak256("MassEnergy")) return address(new MassEnergy());
        if (id == keccak256("IbanMod97")) return address(new IbanMod97(holder));
        if (id == keccak256("Ean13")) return address(new Ean13(holder));
        if (id == keccak256("Utf8Validator")) return address(new Utf8Validator(holder));
        if (id == keccak256("AmGmMeans")) return address(new AmGmMeans());
        if (id == keccak256("ProjectileRange")) return address(new ProjectileRange());
        if (id == keccak256("SafeArithmetic")) return address(new SafeArithmetic(holder));
        if (id == keccak256("GrayCode")) return address(new GrayCode(holder));
        if (id == keccak256("Soundex")) return address(new Soundex(holder));
        revert UnknownContract(contractName);
    }
}
