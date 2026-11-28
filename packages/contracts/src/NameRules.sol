// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Roski name rules — the one name check shared by Roski contracts.
/// @notice Byte-for-byte the rule of BuildPassport._validateName (1-64 bytes, [a-z0-9-], no leading or
///         trailing hyphen; "--" allowed). BuildPassport is frozen (v3 rule 1) and keeps its own copy;
///         test/ValidatorNames.t.sol fuzzes this library against it for parity (D-022).
library NameRules {
    error InvalidName();

    function validate(string calldata name) internal pure {
        bytes calldata b = bytes(name);
        uint256 n = b.length;
        if (n == 0 || n > 64 || b[0] == "-" || b[n - 1] == "-") revert InvalidName();
        for (uint256 i; i < n; ++i) {
            bytes1 ch = b[i];
            if (!((ch >= "a" && ch <= "z") || (ch >= "0" && ch <= "9") || ch == "-")) revert InvalidName();
        }
    }
}
