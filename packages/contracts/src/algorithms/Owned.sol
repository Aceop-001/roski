// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Fixed owner: the deploying wallet. Lets the deployer claim an owner-verified Roski passport for the contract.
abstract contract Owned {
    address public immutable owner;
    constructor() { owner = msg.sender; }
}
