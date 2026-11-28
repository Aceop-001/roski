// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {NameRules} from "./NameRules.sol";

/// @title Roski ValidatorNames — a validator puts a name on its own signing key.
/// @notice Not a token: no transfers, no roles, no pause, no admin, no proxy, no upgrade path.
///         The caller must be the key it names (EIP-712 signature by msg.sender; no relayer path).
contract ValidatorNames is EIP712 {
    struct Claim {
        address validator;
        bytes32 nameHash;
        uint256 nonce;
        uint64 deadline;
    }

    bytes32 private constant CLAIM_TYPEHASH =
        keccak256("Claim(address validator,bytes32 nameHash,uint256 nonce,uint64 deadline)");

    mapping(bytes32 => address) public nameOwner; // nameHash => validator
    mapping(address => string) private _names;    // validator => name
    mapping(address => uint256) public nonces;
    mapping(address => uint64) public namedAt;

    uint256 public count;

    event ValidatorNamed(address indexed validator, string name);
    event ValidatorReleased(address indexed validator, string name);

    error ZeroAddress();
    error InvalidName(); // same selector as NameRules.InvalidName, which is what actually reverts
    error NameTaken();
    error AlreadyNamed();
    error NotNamed();
    error Expired();
    error BadSignature();

    constructor() EIP712("RoskiValidators", "1") {}

    /// @notice Name msg.sender. Order: deadline, name rules, name/holder state, signature, writes.
    ///         A validator that already holds any name gets AlreadyNamed: rename = release() then attest (D-023).
    function attest(string calldata name, uint64 deadline, bytes calldata sig) external {
        if (block.timestamp > deadline) revert Expired();
        NameRules.validate(name);
        bytes32 nameHash = keccak256(bytes(name));
        address holder = nameOwner[nameHash];
        if (holder == msg.sender || bytes(_names[msg.sender]).length != 0) revert AlreadyNamed();
        if (holder != address(0)) revert NameTaken();

        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
            CLAIM_TYPEHASH, msg.sender, nameHash, nonces[msg.sender]++, deadline
        )));
        // well-formed signature by anyone else -> BadSignature; malformed bytes revert inside OZ ECDSA
        // (ECDSAInvalidSignature / ...Length / ...S), as in BuildPassport._checkSignature
        if (ECDSA.recover(digest, sig) != msg.sender) revert BadSignature();

        _names[msg.sender] = name;
        nameOwner[nameHash] = msg.sender;
        namedAt[msg.sender] = uint64(block.timestamp);
        ++count;
        emit ValidatorNamed(msg.sender, name);
    }

    /// @notice Drop msg.sender's name; the name becomes free. The nonce is kept, so old signatures stay dead.
    function release() external {
        string memory name = _names[msg.sender];
        if (bytes(name).length == 0) revert NotNamed();
        delete nameOwner[keccak256(bytes(name))];
        delete _names[msg.sender];
        delete namedAt[msg.sender];
        --count;
        emit ValidatorReleased(msg.sender, name);
    }

    function nameOfValidator(address validator) external view returns (string memory) {
        return _names[validator];
    }

    /// @notice EIP-712 struct hash of a claim (sign `\x19\x01 || domainSeparator || hashClaim(c)`).
    function hashClaim(Claim calldata c) public pure returns (bytes32) {
        if (c.validator == address(0)) revert ZeroAddress();
        return keccak256(abi.encode(CLAIM_TYPEHASH, c.validator, c.nameHash, c.nonce, c.deadline));
    }
}
