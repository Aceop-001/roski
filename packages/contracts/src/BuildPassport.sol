// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// ERC-5192 minimal soulbound interface (interface id 0xb45a3c0e).
interface IERC5192 {
    event Locked(uint256 tokenId);
    event Unlocked(uint256 tokenId);
    function locked(uint256 tokenId) external view returns (bool);
}

/// @title Roski BuildPassport — a verifiable name and owner for a deployed contract.
/// @notice tokenId == uint256(uint160(contractAddr)). Soulbound. Immutable, no proxy.
contract BuildPassport is ERC721, EIP712, AccessControl, Pausable, IERC5192 {
    struct Claim {
        address contractAddr;    // slot 0
        uint64 claimedAt;        // slot 0
        bool attested;           // slot 0
        bool revoked;            // slot 0
        uint16 revocationCount;  // slot 0  (20+8+1+1+2 = 32 bytes exactly)
        address owner;           // slot 1
        bytes32 nameHash;        // slot 2
        bytes32 commitHash;      // slot 3
    }

    mapping(uint256 => Claim) private _claims;
    mapping(uint256 => string) private _nameText;
    mapping(address => uint256) public nonces;
    mapping(bytes32 => uint256) public nameOwner;
    uint256 public totalClaims;

    bytes32 public constant ATTESTOR_ROLE = keccak256("ATTESTOR_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    bytes32 private constant CLAIM_TYPEHASH = keccak256(
        "Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"
    );

    error Expired(); error InvalidName(); error NameTaken(); error BadSignature();
    error AlreadyClaimed(); error AlreadyRevoked(address contractAddr); error Soulbound(); error NotOwner();
    error ZeroAddress(); error NotClaimed();

    event Claimed(
        address indexed contractAddr, address indexed owner, string name, bytes32 commitHash, bool ownerVerified
    );
    event Revoked(address indexed contractAddr, address indexed by);
    event Attested(address indexed contractAddr, address indexed attestor, bool value);

    constructor() ERC721("Roski Build Passport", "ROSKI") EIP712("Roski", "1") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ATTESTOR_ROLE, msg.sender);
        _grantRole(PAUSER_ROLE, msg.sender);
    }

    // ------------------------------------------------------------------ claim (§6.4)

    function claim(address contractAddr, string calldata name, bytes32 commitHash, uint256 deadline,
                   bytes calldata signature) external returns (uint256 tokenId)
    {
        tokenId = uint256(uint160(contractAddr));               // step 0: before any _claims lookup
        if (contractAddr == address(0)) revert ZeroAddress();   // step 0: id 0 is the free/empty sentinel
        _requireNotPaused();                                    // step 1 (D-001: after the zero-address guard)
        if (block.timestamp > deadline) revert Expired();       // step 2
        _validateName(name);                                    // step 3
        bytes32 nameHash = keccak256(bytes(name));              // step 4
        if (nameOwner[nameHash] != 0) revert NameTaken();

        Claim storage c = _claims[tokenId];                     // step 5: state gate before signature work
        if (c.contractAddr != address(0) && !c.revoked) revert AlreadyClaimed();
        if (c.revoked && c.owner != msg.sender) revert AlreadyRevoked(contractAddr);

        _checkSignature(contractAddr, nameHash, commitHash, deadline, signature); // steps 6-7

        bool verified = _control(msg.sender, contractAddr);     // step 8

        bool reclaim = c.revoked;                               // gate proved msg.sender == c.owner
        _mint(msg.sender, tokenId);                             // step 9: both branches, same id
        emit Locked(tokenId);

        c.contractAddr = contractAddr;                          // step 10
        c.claimedAt = uint64(block.timestamp);
        c.nameHash = nameHash;
        c.commitHash = commitHash;
        c.owner = msg.sender;
        if (reclaim) { c.revocationCount++; c.revoked = false; } else { totalClaims++; }
        nameOwner[nameHash] = tokenId;                          // step 11
        _nameText[tokenId] = name;
        emit Claimed(contractAddr, msg.sender, name, commitHash, verified); // step 12
    }

    // ------------------------------------------------------- revoke / attest (§6.6)

    function revoke(address contractAddr) external {
        if (contractAddr == address(0)) revert ZeroAddress();
        uint256 tokenId = uint256(uint160(contractAddr));
        Claim storage c = _claims[tokenId];
        if (c.contractAddr == address(0)) revert NotClaimed();
        if (c.revoked) revert AlreadyRevoked(contractAddr);
        if (c.owner != msg.sender && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) revert NotOwner();

        _burn(tokenId);                  // ownerOf and locked revert from here on

        delete nameOwner[c.nameHash];    // read the hash BEFORE zeroing it
        delete _nameText[tokenId];       // nameOf() -> "" while revoked
        c.nameHash = bytes32(0);         // resolve() reports 0x0 while revoked
        c.revoked = true;                // owner, attested, revocationCount and commitHash survive

        emit Revoked(contractAddr, msg.sender);
    }

    function attest(address contractAddr, bool value) external onlyRole(ATTESTOR_ROLE) {
        _attest(contractAddr, value);
    }

    function attestBatch(address[] calldata addrs, bool value) external onlyRole(ATTESTOR_ROLE) {
        for (uint256 i; i < addrs.length; ++i) _attest(addrs[i], value);
    }

    function _attest(address contractAddr, bool value) internal {
        Claim storage c = _claims[uint256(uint160(contractAddr))];
        if (c.contractAddr == address(0)) revert NotClaimed();
        c.attested = value;
        emit Attested(contractAddr, msg.sender, value);
    }

    function pause() external onlyRole(PAUSER_ROLE) { _pause(); }
    function unpause() external onlyRole(PAUSER_ROLE) { _unpause(); }

    // ------------------------------------------------------------------ views (§6.7)

    function resolve(address contractAddr) external view returns (
        bool claimed, address owner, bytes32 nameHash, bool attested, bool ownerVerified, uint64 claimedAt,
        bool revoked
    ) {
        Claim storage c = _claims[uint256(uint160(contractAddr))];
        claimed = c.owner != address(0) && !c.revoked;
        owner = c.owner;
        nameHash = c.nameHash;
        attested = c.attested;
        ownerVerified = claimed && _control(c.owner, contractAddr); // live probe; D-004
        claimedAt = c.claimedAt;
        revoked = c.revoked;
    }

    function nameOf(address contractAddr) external view returns (string memory) {
        return _nameText[uint256(uint160(contractAddr))];
    }

    function revocations(address contractAddr) external view returns (uint16) {
        return _claims[uint256(uint160(contractAddr))].revocationCount;
    }

    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        Claim storage c = _claims[tokenId];
        // name is restricted to [a-z0-9-] by _validateName, so it is JSON-safe without escaping
        string memory head = string.concat(
            '{"name":"', _nameText[tokenId],
            '","description":"Roski Build Passport","attributes":[{"trait_type":"contract","value":"',
            Strings.toHexString(c.contractAddr),
            '"},{"trait_type":"owner","value":"', Strings.toHexString(c.owner), '"}'
        );
        string memory tail = string.concat(
            ',{"trait_type":"attested","value":', c.attested ? "true" : "false",
            '},{"trait_type":"claimedAt","value":', Strings.toString(c.claimedAt),
            '},{"trait_type":"revocations","value":', Strings.toString(c.revocationCount), "}]}"
        );
        bytes memory json = bytes(string.concat(head, tail));
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, AccessControl) returns (bool) {
        return interfaceId == type(IERC5192).interfaceId || super.supportsInterface(interfaceId);
    }

    // --------------------------------------------------------------- internals

    /// @dev Steps 6-7 of claim: consume the caller's nonce inside the signed struct and require the
    ///      signature to recover to msg.sender. Split out of claim() only to stay under the stack limit
    ///      without via-IR. A well-formed signature by anyone else -> BadSignature(); a malformed one
    ///      reverts inside OZ ECDSA (ECDSAInvalidSignature / ECDSAInvalidSignatureLength / ...S).
    function _checkSignature(address contractAddr, bytes32 nameHash, bytes32 commitHash, uint256 deadline,
                             bytes calldata signature) internal
    {
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
            CLAIM_TYPEHASH, contractAddr, msg.sender, nameHash, commitHash, nonces[msg.sender]++, deadline
        )));
        if (ECDSA.recover(digest, signature) != msg.sender) revert BadSignature();
    }

    /// @dev Honesty check (§6.5). Never reverts; any non-canonical answer means "declared".
    function _control(address who, address target) internal view returns (bool) {
        if (who == address(0)) return false;
        (bool ok, bytes memory ret) = target.staticcall{gas: 30_000}(abi.encodeWithSignature("owner()"));
        if (!ok || ret.length != 32) return false;
        uint256 word;
        assembly {
            word := mload(add(ret, 32))
        }
        if (word >> 160 != 0) return false; // dirty upper 96 bits: not a canonical address
        return address(uint160(word)) == who;
    }

    /// @dev 1-64 bytes, [a-z0-9-] only, no leading/trailing hyphen.
    function _validateName(string calldata name) internal pure {
        bytes calldata b = bytes(name);
        uint256 n = b.length;
        if (n == 0 || n > 64 || b[0] == "-" || b[n - 1] == "-") revert InvalidName();
        for (uint256 i; i < n; ++i) {
            bytes1 ch = b[i];
            if (!((ch >= "a" && ch <= "z") || (ch >= "0" && ch <= "9") || ch == "-")) revert InvalidName();
        }
    }

    /// @dev Soulbound gate: mint (from == 0) and burn (to == 0) pass; peer-to-peer transfers revert.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }
}
