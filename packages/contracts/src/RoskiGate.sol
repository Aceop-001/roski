// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Roski RoskiGate — read-only eligibility checks other contracts call.
/// @notice No storage, no owner, no setters, no receive, no fallback, no upgrade path.
///         Every dependency call is a staticcall capped at 30,000 gas; a revert, out-of-gas, empty or malformed
///         answer counts as "false". isEligible and describe never revert.
/// @dev    `who` is named when BuildPassport.nameOf(who) is non-empty (a claimed, unrevoked contract) or
///         ValidatorNames.nameOfValidator(who) is non-empty (D-024).
contract RoskiGate {
    uint8 public constant TIER_NAMED = 1;
    uint8 public constant TIER_PRO = 2;
    uint8 public constant TIER_PROTOCOL = 3;

    uint256 private constant CALL_GAS = 30_000;

    address public immutable passport;      // BuildPassport — required
    address public immutable validators;    // ValidatorNames — required
    /// @notice address(0) → the QIE ID criterion is skipped and treated as satisfied.
    address public immutable qieIdResolver;
    /// @notice address(0) → the balance criterion is skipped and treated as satisfied (balance reads max).
    address public immutable qusdc;
    uint256 public immutable proThreshold;  // QUSDC base units (6 decimals: 25 QUSDC = 25_000_000)

    error ZeroAddress();

    /// @dev passport and validators cannot be address(0): "skipped = satisfied" would make every address named.
    constructor(address passport_, address validators_, address qieIdResolver_, address qusdc_, uint256 proThreshold_) {
        if (passport_ == address(0) || validators_ == address(0)) revert ZeroAddress();
        passport = passport_;
        validators = validators_;
        qieIdResolver = qieIdResolver_;
        qusdc = qusdc_;
        proThreshold = proThreshold_;
    }

    function isEligible(address who, uint8 tier) external view returns (bool) {
        if (tier == 0 || tier > TIER_PROTOCOL) return false;
        bool viaValidator = _hasText(validators, abi.encodeWithSignature("nameOfValidator(address)", who));
        if (!viaValidator && !_hasText(passport, abi.encodeWithSignature("nameOf(address)", who))) return false;
        if (tier == TIER_NAMED) return true;
        (bool balOk, uint256 bal) = _balance(who);
        if (!balOk || bal < proThreshold) return false;
        if (tier == TIER_PRO) return true;
        return viaValidator || _hasQieId(who);
    }

    function describe(address who)
        external view returns (bool hasName, bool hasValidatorName, bool hasQieId, uint256 qusdcBalance)
    {
        hasName = _hasText(passport, abi.encodeWithSignature("nameOf(address)", who));
        hasValidatorName = _hasText(validators, abi.encodeWithSignature("nameOfValidator(address)", who));
        hasQieId = _hasQieId(who);
        (, qusdcBalance) = _balance(who);   // a failed read reports 0
    }

    function _hasQieId(address who) internal view returns (bool) {
        if (qieIdResolver == address(0)) return true;
        return _hasText(qieIdResolver, abi.encodeWithSignature("resolve(address)", who));
    }

    function _balance(address who) internal view returns (bool ok, uint256 bal) {
        if (qusdc == address(0)) return (true, type(uint256).max);
        bytes memory data = abi.encodeWithSignature("balanceOf(address)", who);
        address t = qusdc;
        assembly {
            ok := staticcall(CALL_GAS, t, add(data, 32), mload(data), 0, 0)
            if lt(returndatasize(), 32) { ok := 0 }
            if ok {
                returndatacopy(0, 0, 32)        // first word only: no memory expansion from a large answer
                bal := mload(0)
            }
        }
    }

    /// @dev true iff `target` answers `data` with a well-formed ABI string of length > 0.
    ///      Checks returndatasize >= 64, offset + 32 <= size and offset + 32 + length <= size by hand, copying at
    ///      most two words, so no answer can make this revert or expand memory.
    function _hasText(address target, bytes memory data) internal view returns (bool r) {
        assembly {
            if staticcall(CALL_GAS, target, add(data, 32), mload(data), 0, 0) {
                let size := returndatasize()
                if iszero(lt(size, 64)) {
                    returndatacopy(0, 0, 32)
                    let off := mload(0)
                    if iszero(gt(off, sub(size, 32))) {
                        returndatacopy(0, off, 32)
                        let len := mload(0)
                        r := and(gt(len, 0), iszero(gt(len, sub(sub(size, off), 32))))
                    }
                }
            }
        }
    }
}
