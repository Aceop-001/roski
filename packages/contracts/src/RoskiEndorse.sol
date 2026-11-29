// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title RoskiEndorse
/// @notice Any wallet can endorse a contract once, and take it back. No admin, no fees, no upgrade path.
///         An endorsement says "I vouch for this contract"; it is not a safety rating.
contract RoskiEndorse {
    /// target contract => endorser => endorsed
    mapping(address => mapping(address => bool)) private _endorsed;
    mapping(address => uint256) private _count;

    event Endorsed(address indexed target, address indexed endorser, uint256 newCount);
    event EndorsementRevoked(address indexed target, address indexed endorser, uint256 newCount);

    error AlreadyEndorsed();
    error NotEndorsed();
    error SelfEndorsement();

    function endorse(address target) external {
        if (target == msg.sender) revert SelfEndorsement();
        if (_endorsed[target][msg.sender]) revert AlreadyEndorsed();
        _endorsed[target][msg.sender] = true;
        uint256 n = _count[target] + 1;
        _count[target] = n;
        emit Endorsed(target, msg.sender, n);
    }

    function revoke(address target) external {
        if (!_endorsed[target][msg.sender]) revert NotEndorsed();
        _endorsed[target][msg.sender] = false;
        uint256 n = _count[target] - 1;
        _count[target] = n;
        emit EndorsementRevoked(target, msg.sender, n);
    }

    function endorsementCount(address target) external view returns (uint256) {
        return _count[target];
    }

    function hasEndorsed(address target, address endorser) external view returns (bool) {
        return _endorsed[target][endorser];
    }
}
