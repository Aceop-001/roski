// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Binary byte units.
/// @notice Roski team demo contract. Converts between bytes and kibibytes, mebibytes, gibibytes and the
///         larger powers of 1024, through exbibytes. Shift 0 is bytes, 1 is KiB, 2 is MiB, up to 6 for EiB.
contract BinaryUnits {
    /// @notice Holder wallet. Distinct from the deployer, so a passport claimed by the deployer is self-declared.
    address public immutable owner;

    error ZeroOwner();
    error UnitTooLarge();
    error Overflow();
    error NotAligned();

    constructor(address owner_) {
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;
    }

    /// @notice `amount` of the given unit, in bytes. `unit` 0..6 is bytes, KiB, MiB, GiB, TiB, PiB, EiB.
    function toBytes(uint256 amount, uint8 unit) external pure returns (uint256) {
        uint256 bits = _bits(unit);
        if (amount > (type(uint256).max >> bits)) revert Overflow();
        return amount << bits;
    }

    /// @notice How many whole units fit in `amount` bytes. Reverts unless `amount` is an exact multiple.
    function fromBytes(uint256 amount, uint8 unit) external pure returns (uint256) {
        uint256 bits = _bits(unit);
        uint256 size = uint256(1) << bits;
        if (amount % size != 0) revert NotAligned();
        return amount >> bits;
    }

    function _bits(uint8 unit) private pure returns (uint256) {
        if (unit > 6) revert UnitTooLarge();
        return uint256(unit) * 10;
    }
}
