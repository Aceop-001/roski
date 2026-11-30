// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Semantic version core comparison.
/// @notice Roski team demo contract. Parses and compares MAJOR.MINOR.PATCH. Pre-release and build
///         metadata are rejected. A component may be "0" but may not have a leading zero. Each component
///         is at most 18 digits.
contract Semver {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error InvalidSemver();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice major, minor, patch.
    function parse(string calldata text) public pure returns (uint256 major, uint256 minor, uint256 patch) {
        bytes calldata b = bytes(text);
        (major, minor, patch) = _parse(b);
    }

    /// @notice -1 when a < b, 0 when equal, 1 when a > b, compared numerically component by component.
    function compare(string calldata a, string calldata b) external pure returns (int256) {
        (uint256 a0, uint256 a1, uint256 a2) = _parse(bytes(a));
        (uint256 b0, uint256 b1, uint256 b2) = _parse(bytes(b));
        if (a0 != b0) return a0 < b0 ? int256(-1) : int256(1);
        if (a1 != b1) return a1 < b1 ? int256(-1) : int256(1);
        if (a2 != b2) return a2 < b2 ? int256(-1) : int256(1);
        return 0;
    }

    function _parse(bytes calldata b) private pure returns (uint256 major, uint256 minor, uint256 patch) {
        uint256 p0 = _dot(b, 0);
        uint256 p1 = _dot(b, p0 + 1);
        major = _component(b, 0, p0);
        minor = _component(b, p0 + 1, p1);
        patch = _component(b, p1 + 1, b.length);
        // A trailing dot would make the last component empty and revert. An extra dot inside the patch too.
        for (uint256 i = p1 + 1; i < b.length; ++i) if (b[i] == ".") revert InvalidSemver();
    }

    function _dot(bytes calldata b, uint256 from) private pure returns (uint256) {
        for (uint256 i = from; i < b.length; ++i) if (b[i] == ".") return i;
        revert InvalidSemver();
    }

    function _component(bytes calldata b, uint256 from, uint256 to) private pure returns (uint256 val) {
        if (to <= from) revert InvalidSemver();
        uint256 n = to - from;
        if (n > 18) revert InvalidSemver();
        if (n > 1 && b[from] == "0") revert InvalidSemver();
        for (uint256 i = from; i < to; ++i) {
            bytes1 c = b[i];
            if (c < "0" || c > "9") revert InvalidSemver();
            val = val * 10 + uint256(uint8(c) - 48);
        }
    }
}
