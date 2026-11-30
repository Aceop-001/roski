// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {BuildPassport} from "../src/BuildPassport.sol";
import {EuclidGCD} from "../src/algorithms/EuclidGCD.sol";
import {NewtonSqrt} from "../src/algorithms/NewtonSqrt.sol";
import {ModExp} from "../src/algorithms/ModExp.sol";
import {MillerRabin} from "../src/algorithms/MillerRabin.sol";
import {FibonacciDoubling} from "../src/algorithms/FibonacciDoubling.sol";
import {BinomialCoefficient} from "../src/algorithms/BinomialCoefficient.sol";
import {ModularInverse} from "../src/algorithms/ModularInverse.sol";
import {CollatzSteps} from "../src/algorithms/CollatzSteps.sol";
import {CatalanNumbers} from "../src/algorithms/CatalanNumbers.sol";
import {IntegerLog2} from "../src/algorithms/IntegerLog2.sol";

/// Deploys algorithm #ALGO (0-9) from CLAIMANT_KEY and claims its passport. The contract's owner() is the deployer, so
/// the passport is owner-verified. These are Roski team demo contracts, labelled as such in docs/DEPLOYMENTS.md.
/// PASSPORT_ADDRESS=0x… CLAIMANT_KEY=0x… ALGO=0 forge script script/DeployAlgorithm.s.sol --rpc-url … --broadcast
/// Same mainnet guard as Deploy.s.sol (D-006).
contract DeployAlgorithm is Script {
    bytes32 internal constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );

    function nameOf(uint256 i) public pure returns (string memory) {
        string[10] memory n = ["euclid-gcd", "newton-sqrt", "modexp-square-multiply", "miller-rabin-u64", "fibonacci-doubling",
            "binomial-coefficient", "modular-inverse", "collatz-steps", "catalan-numbers", "integer-log2"];
        return n[i];
    }

    function _deploy(uint256 i) internal returns (address) {
        if (i == 0) return address(new EuclidGCD());
        if (i == 1) return address(new NewtonSqrt());
        if (i == 2) return address(new ModExp());
        if (i == 3) return address(new MillerRabin());
        if (i == 4) return address(new FibonacciDoubling());
        if (i == 5) return address(new BinomialCoefficient());
        if (i == 6) return address(new ModularInverse());
        if (i == 7) return address(new CollatzSteps());
        if (i == 8) return address(new CatalanNumbers());
        if (i == 9) return address(new IntegerLog2());
        revert("ALGO must be 0-9");
    }

    function run() external {
        if (block.chainid == 1990) {
            require(vm.envOr("ROSKI_MAINNET_APPROVED", false), "mainnet deploys need explicit owner approval");
        }
        BuildPassport p = BuildPassport(vm.envAddress("PASSPORT_ADDRESS"));
        uint256 pk = vm.envUint("CLAIMANT_KEY");
        uint256 algo = vm.envUint("ALGO");
        address me = vm.addr(pk);
        string memory name = nameOf(algo);
        bytes32 commit = keccak256(abi.encodePacked("roski-algorithm:", name));
        uint256 deadline = block.timestamp + 1 hours;

        vm.startBroadcast(pk);
        address t = _deploy(algo);
        bytes32 ds = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Roski"), keccak256("1"), block.chainid, address(p)));
        bytes32 sh = keccak256(abi.encode(CLAIM_TYPEHASH, t, me, keccak256(bytes(name)), commit, p.nonces(me), deadline));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, keccak256(abi.encodePacked("\x19\x01", ds, sh)));
        p.claim(t, name, commit, deadline, abi.encodePacked(r, s, v));
        vm.stopBroadcast();

        console2.log("algorithm", name);
        console2.log("contract", t);
        console2.log("claimant", me);
    }
}
