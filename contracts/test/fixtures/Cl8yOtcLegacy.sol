// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

/// @title Cl8yOtc
/// @notice Minimal trusted-owner OTC: users swap USDT for CL8Y at an owner-set rate.
contract Cl8yOtcLegacy is Initializable, OwnableUpgradeable, UUPSUpgradeable {
    using SafeERC20 for IERC20;

    /// @dev One whole CL8Y (18 decimals).
    uint256 public constant CL8Y_UNIT = 1e18;

    /// @dev Default rate: 0.70 USDT per 1 CL8Y (both 18 decimals).
    uint256 public constant DEFAULT_RATE = 7e17;

    IERC20 public cl8y;
    IERC20 public usdt;
    address public destination;
    uint256 public rate;
    uint256 public totalUsdtSpent;

    event Swapped(address indexed user, uint256 usdtIn, uint256 cl8yOut);
    event RateUpdated(uint256 rate);
    event DestinationUpdated(address indexed destination);

    error InvalidRate();
    error InvalidAmount();
    error InvalidDestination();
    error InsufficientCl8y();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address owner_,
        address cl8y_,
        address usdt_,
        address destination_,
        uint256 rate_
    ) external initializer {
        if (cl8y_ == address(0) || usdt_ == address(0)) revert InvalidDestination();
        if (destination_ == address(0)) revert InvalidDestination();
        uint256 initialRate = rate_ == 0 ? DEFAULT_RATE : rate_;
        if (initialRate == 0) revert InvalidRate();

        __Ownable_init(owner_);

        cl8y = IERC20(cl8y_);
        usdt = IERC20(usdt_);
        destination = destination_;
        rate = initialRate;
    }

    /// @notice Swap USDT for CL8Y at the current rate. USDT is sent directly to destination.
    function swap(uint256 usdtAmount) external {
        if (usdtAmount == 0) revert InvalidAmount();

        uint256 cl8yOut = computeCl8yOut(usdtAmount, rate);
        if (cl8yOut == 0) revert InvalidAmount();
        if (cl8y.balanceOf(address(this)) < cl8yOut) revert InsufficientCl8y();

        usdt.safeTransferFrom(msg.sender, destination, usdtAmount);
        cl8y.safeTransfer(msg.sender, cl8yOut);

        totalUsdtSpent += usdtAmount;
        emit Swapped(msg.sender, usdtAmount, cl8yOut);
    }

    /// @notice Owner: update USDT base units per 1 whole CL8Y.
    function updateRate(uint256 newRate) external onlyOwner {
        if (newRate == 0) revert InvalidRate();
        rate = newRate;
        emit RateUpdated(newRate);
    }

    /// @notice Owner: update USDT destination address.
    function updateDestination(address newDestination) external onlyOwner {
        if (newDestination == address(0)) revert InvalidDestination();
        destination = newDestination;
        emit DestinationUpdated(newDestination);
    }

    /// @notice View: CL8Y output for a given USDT input (floored).
    function simulateSwap(uint256 usdtIn) external view returns (uint256) {
        return computeCl8yOut(usdtIn, rate);
    }

    /// @dev cl8yOut = usdtIn * 1e18 / rate (floored)
    function computeCl8yOut(uint256 usdtIn, uint256 rate_) public pure returns (uint256) {
        if (rate_ == 0) revert InvalidRate();
        return Math.mulDiv(usdtIn, CL8Y_UNIT, rate_);
    }

    function _authorizeUpgrade(address) internal override onlyOwner {}
}
