// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title CRC-32/ISO-HDLC.
/// @notice Roski team demo contract. The reflected CRC-32 used by ZIP, PNG and Ethernet, polynomial 0xEDB88320,
///         initial value and final xor both 0xFFFFFFFF. The check value of the ASCII bytes "123456789" is 0xCBF43926.
contract Crc32 {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice CRC-32 of `data`. Empty input is 0.
    function crc32(bytes calldata data) external pure returns (uint32 crc) {
        crc = 0xFFFFFFFF;
        for (uint256 i; i < data.length; ++i) {
            crc ^= uint32(uint8(data[i]));
            for (uint256 b; b < 8; ++b) {
                if ((crc & 1) == 1) crc = (crc >> 1) ^ 0xEDB88320;
                else crc >>= 1;
            }
        }
        crc = ~crc;
    }
}
