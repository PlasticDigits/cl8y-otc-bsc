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
contract Cl8yOtc is Initializable, OwnableUpgradeable, UUPSUpgradeable {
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

    /// @custom:storage-location erc7201:cl8y.storage.Cl8yOtc.Pause
    struct PauseStorage {
        bool paused;
        address guardian;
    }

    // keccak256(abi.encode(uint256(keccak256("cl8y.storage.Cl8yOtc.Pause")) - 1)) & ~bytes32(uint256(0xff))
    // Separate from the existing linear token/destination/rate/total slots and inherited OZ namespaces.
    bytes32 private constant PAUSE_STORAGE_LOCATION =
        0x502a0c6f3ac90cb325a4e81506bbd6ecd5431b4d38f9eba67d2927087f32eb00;

    event Swapped(address indexed user, uint256 usdtIn, uint256 cl8yOut);
    event RateUpdated(uint256 rate);
    event DestinationUpdated(address indexed destination);
    event Paused(address indexed account);
    event Unpaused(address indexed account);
    event PauseGuardianUpdated(address indexed previousGuardian, address indexed newGuardian);

    error InvalidRate();
    error InvalidAmount();
    error InvalidDestination();
    error InsufficientCl8y();
    error UnauthorizedPauser(address account);
    error EnforcedPause();
    error ExpectedPause();

    modifier whenNotPaused() {
        if (paused()) revert EnforcedPause();
        _;
    }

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
    function swap(uint256 usdtAmount) external whenNotPaused {
        if (usdtAmount == 0) revert InvalidAmount();

        uint256 cl8yOut = computeCl8yOut(usdtAmount, rate);
        if (cl8yOut == 0) revert InvalidAmount();
        if (cl8y.balanceOf(address(this)) < cl8yOut) revert InsufficientCl8y();

        usdt.safeTransferFrom(msg.sender, destination, usdtAmount);
        cl8y.safeTransfer(msg.sender, cl8yOut);

        totalUsdtSpent += usdtAmount;
        emit Swapped(msg.sender, usdtAmount, cl8yOut);
    }

    /// @notice Whether new swaps are paused. Fresh and upgraded legacy proxies default to false.
    function paused() public view returns (bool) {
        return _getPauseStorage().paused;
    }

    /// @notice A guardian can only pause intake; zero disables the guardian role.
    function pauseGuardian() public view returns (address) {
        return _getPauseStorage().guardian;
    }

    /// @notice Owner: set or revoke the dedicated pause-only guardian.
    function setPauseGuardian(address newGuardian) external onlyOwner {
        PauseStorage storage state = _getPauseStorage();
        address previous = state.guardian;
        state.guardian = newGuardian;
        emit PauseGuardianUpdated(previous, newGuardian);
    }

    /// @notice Owner or configured guardian: stop new swaps without blocking owner recovery/configuration.
    function pause() public {
        PauseStorage storage state = _getPauseStorage();
        address caller = _msgSender();
        if (caller != owner() && (state.guardian == address(0) || caller != state.guardian)) {
            revert UnauthorizedPauser(caller);
        }
        if (state.paused) revert EnforcedPause();
        state.paused = true;
        emit Paused(caller);
    }

    /// @notice Owner only: explicit recovery; guardians cannot resume swaps.
    function unpause() public onlyOwner {
        PauseStorage storage state = _getPauseStorage();
        if (!state.paused) revert ExpectedPause();
        state.paused = false;
        emit Unpaused(_msgSender());
    }

    function _getPauseStorage() private pure returns (PauseStorage storage state) {
        assembly {
            state.slot := PAUSE_STORAGE_LOCATION
        }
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
