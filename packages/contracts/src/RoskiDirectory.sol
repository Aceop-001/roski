// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// Read-only view of BuildPassport used here (BuildPassport itself is frozen and never written to).
interface IPassportRead {
    function resolve(address contractAddr)
        external
        view
        returns (
            bool claimed,
            address owner,
            bytes32 nameHash,
            bool attested,
            bool ownerVerified,
            uint64 claimedAt,
            bool revoked
        );
    function nameOf(address contractAddr) external view returns (string memory);
}

/// @title RoskiDirectory
/// @notice Permissionless name proposals for QIE contracts, plus one tier for every address.
///         A proposal is a suggestion, not a claim; only a BuildPassport is a claim.
/// @dev    Tier order, highest first:
///         3 ATTESTED  passport attested by Roski
///         2 OWNER     passport whose owner() matched the claimant (read live)
///         1 SELF      passport without an owner match, or the contract proposed its own name
///         0 PROPOSED  someone else proposed the name
///       255 UNNAMED
contract RoskiDirectory {
    IPassportRead public immutable passport;
    address public admin;

    uint8 public constant TIER_UNNAMED = 255;
    uint8 public constant TIER_PROPOSED = 0;
    uint8 public constant TIER_SELF = 1;
    uint8 public constant TIER_OWNER = 2;
    uint8 public constant TIER_ATTESTED = 3;
    uint256 public constant MAX_BATCH = 64;
    uint256 internal constant PASSPORT_GAS = 100_000; // resolve() + its own 30k owner() probe

    struct Proposal {
        address proposer;
        uint64 proposedAt;
        string label;
    }

    mapping(address => Proposal) public proposalOf;

    event NameProposed(address indexed target, address indexed proposer, string label);
    event ProposalWithdrawn(address indexed target, address indexed by);
    event AdminChanged(address indexed previous, address indexed next);

    error LabelTooShort();
    error LabelTooLong();
    error LabelNotNormalized();
    error NotProposerOrAdmin();
    error NotAdmin();
    error NotAContract();
    error NoProposal();
    error BatchTooLarge();
    error LengthMismatch();
    error ZeroAddress();

    /// @param admin_ receives the admin role directly, so the deploying key never holds it.
    constructor(address passport_, address admin_) {
        if (passport_ == address(0) || admin_ == address(0)) revert ZeroAddress();
        passport = IPassportRead(passport_);
        admin = admin_;
        emit AdminChanged(address(0), admin_);
        _store(address(this), "roski-directory", address(this)); // the directory names itself (tier SELF)
    }

    // ------------------------------------------------------------------ writes

    function propose(address target, string calldata label) external {
        _propose(target, label);
    }

    function proposeMany(address[] calldata targets, string[] calldata labels) external {
        if (targets.length != labels.length) revert LengthMismatch();
        if (targets.length > MAX_BATCH) revert BatchTooLarge();
        for (uint256 i; i < targets.length; ++i) {
            _propose(targets[i], labels[i]);
        }
    }

    function withdraw(address target) external {
        Proposal storage pr = proposalOf[target];
        if (pr.proposer == address(0)) revert NoProposal();
        if (msg.sender != pr.proposer && msg.sender != admin) revert NotProposerOrAdmin();
        delete proposalOf[target];
        emit ProposalWithdrawn(target, msg.sender);
    }

    function setAdmin(address next) external {
        if (msg.sender != admin) revert NotAdmin();
        if (next == address(0)) revert ZeroAddress();
        emit AdminChanged(admin, next);
        admin = next;
    }

    // ------------------------------------------------------------------ reads (never revert)

    function tierOf(address target) public view returns (uint8) {
        (bool claimed, bool attested, bool ownerVerified) = _passport(target);
        if (claimed) {
            if (attested) return TIER_ATTESTED;
            return ownerVerified ? TIER_OWNER : TIER_SELF;
        }
        address proposer = proposalOf[target].proposer;
        if (proposer == address(0)) return TIER_UNNAMED;
        return proposer == target ? TIER_SELF : TIER_PROPOSED;
    }

    function nameOf(address target) external view returns (string memory name, uint8 tier) {
        tier = tierOf(target);
        if (tier == TIER_UNNAMED) return ("", tier);
        (bool claimed,,) = _passport(target);
        if (claimed) {
            try passport.nameOf{gas: PASSPORT_GAS}(target) returns (string memory n) {
                return (n, tier);
            } catch {
                return ("", tier);
            }
        }
        return (proposalOf[target].label, tier);
    }

    // ------------------------------------------------------------------ internals

    function _propose(address target, string calldata label) internal {
        if (target == address(0)) revert ZeroAddress();
        if (msg.sender != target && target.code.length == 0) revert NotAContract();
        address current = proposalOf[target].proposer;
        if (current != address(0) && msg.sender != current && msg.sender != admin && msg.sender != target) {
            revert NotProposerOrAdmin();
        }
        _validate(label);
        _store(target, label, msg.sender);
    }

    function _store(address target, string memory label, address proposer) internal {
        proposalOf[target] = Proposal(proposer, uint64(block.timestamp), label);
        emit NameProposed(target, proposer, label);
    }

    /// Reads resolve() as raw words: a call that fails or returns short or odd data counts as "no passport".
    function _passport(address target) internal view returns (bool claimed, bool attested, bool ownerVerified) {
        (bool ok, bytes memory ret) =
            address(passport).staticcall{gas: PASSPORT_GAS}(abi.encodeCall(IPassportRead.resolve, (target)));
        if (!ok || ret.length < 224) return (false, false, false);
        (uint256 c,,, uint256 a, uint256 v) = abi.decode(ret, (uint256, uint256, uint256, uint256, uint256));
        return (c == 1, a == 1, v == 1);
    }

    /// 3-32 bytes of [a-z0-9-], no leading or trailing hyphen, and not a 0x-prefixed hex string.
    function _validate(string calldata label) internal pure {
        bytes calldata b = bytes(label);
        uint256 n = b.length;
        if (n < 3) revert LabelTooShort();
        if (n > 32) revert LabelTooLong();
        if (b[0] == "-" || b[n - 1] == "-") revert LabelNotNormalized();
        bool hexOnly = b[0] == "0" && b[1] == "x";
        for (uint256 i; i < n; ++i) {
            bytes1 ch = b[i];
            bool digit = ch >= "0" && ch <= "9";
            if (!((ch >= "a" && ch <= "z") || digit || ch == "-")) revert LabelNotNormalized();
            if (i >= 2 && !(digit || (ch >= "a" && ch <= "f"))) hexOnly = false;
        }
        if (hexOnly) revert LabelNotNormalized();
    }
}
