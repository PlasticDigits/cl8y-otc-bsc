// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {Cl8yOtc} from "../src/Cl8yOtc.sol";
import {Cl8yOtcLegacy} from "./fixtures/Cl8yOtcLegacy.sol";
import {MockERC20} from "./MockERC20.sol";

abstract contract PauseFixture is Test {
    Cl8yOtc internal otc;
    MockERC20 internal cl8y;
    MockERC20 internal usdt;
    address internal owner = makeAddr("owner");
    address internal guardian = makeAddr("guardian");
    address internal stranger = makeAddr("stranger");
    address internal buyer = makeAddr("buyer");
    address internal treasury = makeAddr("treasury");
    uint256 internal constant RATE = 7e17;

    function setUp() public {
        cl8y = new MockERC20("CL8Y", "CL8Y", 18);
        usdt = new MockERC20("USDT", "USDT", 18);
        otc = Cl8yOtc(
            address(
                new ERC1967Proxy(
                    address(new Cl8yOtc()),
                    abi.encodeCall(Cl8yOtc.initialize, (owner, address(cl8y), address(usdt), treasury, RATE))
                )
            )
        );
        cl8y.mint(address(otc), 100e18);
        usdt.mint(buyer, 100e18);
        vm.prank(buyer);
        usdt.approve(address(otc), type(uint256).max);
    }

    function configureGuardian() internal {
        vm.prank(owner);
        otc.setPauseGuardian(guardian);
    }

    function ownerError(address caller) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, caller);
    }
}

contract Cl8yOtcPauseRolesTest is PauseFixture {
    function test_freshProxyDefaultsOpenWithoutGuardian() public view {
        assertFalse(otc.paused());
        assertEq(otc.pauseGuardian(), address(0));
        assertEq(otc.owner(), owner);
    }

    function test_ownerCanPauseAndExplicitlyResume() public {
        vm.prank(owner);
        vm.expectEmit(true, false, false, true);
        emit Cl8yOtc.Paused(owner);
        otc.pause();
        assertTrue(otc.paused());
        vm.prank(owner);
        vm.expectEmit(true, false, false, true);
        emit Cl8yOtc.Unpaused(owner);
        otc.unpause();
        assertFalse(otc.paused());
        vm.prank(buyer);
        otc.swap(RATE);
        assertEq(cl8y.balanceOf(buyer), 1e18);
        assertEq(usdt.balanceOf(treasury), RATE);
    }

    function test_guardianCanOnlyPauseAndCannotAcquireOwnerPowers() public {
        configureGuardian();
        vm.prank(guardian);
        otc.pause();
        assertTrue(otc.paused());
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        otc.unpause();
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        otc.setPauseGuardian(stranger);
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        otc.updateRate(8e17);
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        otc.updateDestination(stranger);
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        otc.transferOwnership(guardian);
        Cl8yOtc replacement = new Cl8yOtc();
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        otc.upgradeToAndCall(address(replacement), "");
        assertEq(otc.owner(), owner);
        assertEq(otc.rate(), RATE);
        assertEq(otc.destination(), treasury);
        assertEq(cl8y.balanceOf(address(otc)), 100e18);
    }

    function test_strangerCannotPauseOrChangeGuardian() public {
        configureGuardian();
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Cl8yOtc.UnauthorizedPauser.selector, stranger));
        otc.pause();
        vm.prank(stranger);
        vm.expectRevert(ownerError(stranger));
        otc.setPauseGuardian(stranger);
    }

    function test_guardianRotationAndZeroRevocationApplyImmediately() public {
        vm.prank(owner);
        vm.expectEmit(true, true, false, true);
        emit Cl8yOtc.PauseGuardianUpdated(address(0), guardian);
        otc.setPauseGuardian(guardian);
        vm.prank(owner);
        otc.setPauseGuardian(stranger);
        vm.prank(guardian);
        vm.expectRevert(abi.encodeWithSelector(Cl8yOtc.UnauthorizedPauser.selector, guardian));
        otc.pause();
        vm.prank(stranger);
        otc.pause();
        vm.startPrank(owner);
        otc.setPauseGuardian(address(0));
        otc.unpause();
        vm.stopPrank();
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Cl8yOtc.UnauthorizedPauser.selector, stranger));
        otc.pause();
        vm.prank(owner);
        otc.pause();
        assertTrue(otc.paused());
        assertEq(otc.pauseGuardian(), address(0));
    }

    function test_pausedSwapMovesNoTokensAllowanceOrAccounting() public {
        configureGuardian();
        vm.prank(guardian);
        otc.pause();
        uint256 approval = usdt.allowance(buyer, address(otc));
        vm.prank(buyer);
        vm.expectRevert(Cl8yOtc.EnforcedPause.selector);
        otc.swap(RATE);
        assertEq(usdt.balanceOf(buyer), 100e18);
        assertEq(usdt.balanceOf(treasury), 0);
        assertEq(usdt.allowance(buyer, address(otc)), approval);
        assertEq(cl8y.balanceOf(buyer), 0);
        assertEq(cl8y.balanceOf(address(otc)), 100e18);
        assertEq(otc.totalUsdtSpent(), 0);
    }

    function test_pauseDoesNotFreezeQuotesOwnerConfigurationOrFunding() public {
        vm.prank(owner);
        otc.pause();
        assertEq(otc.simulateSwap(RATE), 1e18);
        address replacementTreasury = makeAddr("replacementTreasury");
        vm.startPrank(owner);
        otc.updateRate(8e17);
        otc.updateDestination(replacementTreasury);
        vm.stopPrank();
        cl8y.mint(stranger, 1e18);
        vm.prank(stranger);
        cl8y.transfer(address(otc), 1e18);
        assertTrue(otc.paused());
        assertEq(otc.rate(), 8e17);
        assertEq(otc.destination(), replacementTreasury);
        assertEq(cl8y.balanceOf(address(otc)), 101e18);
    }

    function test_duplicateTransitionsRevert() public {
        vm.startPrank(owner);
        vm.expectRevert(Cl8yOtc.ExpectedPause.selector);
        otc.unpause();
        otc.pause();
        vm.expectRevert(Cl8yOtc.EnforcedPause.selector);
        otc.pause();
        vm.stopPrank();
    }
}

/// @dev Test-only owner recovery extension; no withdrawal method is added to production Cl8yOtc.
contract OwnerRecoveryHarness is Cl8yOtc {
    function recoverInventory(address recipient, uint256 amount) external onlyOwner {
        cl8y.transfer(recipient, amount);
    }
}

contract Cl8yOtcPauseUpgradeTest is PauseFixture {
    function test_existingLegacyProxyKeepsPopulatedLinearAndOwnerState() public {
        Cl8yOtcLegacy legacy = Cl8yOtcLegacy(
            address(
                new ERC1967Proxy(
                    address(new Cl8yOtcLegacy()),
                    abi.encodeCall(Cl8yOtcLegacy.initialize, (owner, address(cl8y), address(usdt), treasury, RATE))
                )
            )
        );
        cl8y.mint(address(legacy), 50e18);
        address changedTreasury = makeAddr("changedTreasury");
        vm.startPrank(owner);
        legacy.updateRate(8e17);
        legacy.updateDestination(changedTreasury);
        vm.stopPrank();
        vm.startPrank(buyer);
        usdt.approve(address(legacy), 8e17);
        legacy.swap(8e17);
        vm.stopPrank();
        bytes32[5] memory beforeSlots;
        for (uint256 i; i < 5; ++i) {
            beforeSlots[i] = vm.load(address(legacy), bytes32(i));
        }
        Cl8yOtc implementation = new Cl8yOtc();
        vm.prank(owner);
        legacy.upgradeToAndCall(address(implementation), "");
        Cl8yOtc upgraded = Cl8yOtc(address(legacy));
        assertEq(upgraded.owner(), owner);
        assertEq(address(upgraded.cl8y()), address(cl8y));
        assertEq(address(upgraded.usdt()), address(usdt));
        assertEq(upgraded.destination(), changedTreasury);
        assertEq(upgraded.rate(), 8e17);
        assertEq(upgraded.totalUsdtSpent(), 8e17);
        assertFalse(upgraded.paused());
        assertEq(upgraded.pauseGuardian(), address(0));
        vm.startPrank(owner);
        upgraded.setPauseGuardian(guardian);
        upgraded.pause();
        vm.stopPrank();
        for (uint256 i; i < 5; ++i) {
            assertEq(vm.load(address(upgraded), bytes32(i)), beforeSlots[i]);
        }
        bytes32 namespace = bytes32(
            uint256(keccak256(abi.encode(uint256(keccak256("cl8y.storage.Cl8yOtc.Pause")) - 1))) & ~uint256(0xff)
        );
        assertEq(vm.load(address(upgraded), namespace), bytes32((uint256(uint160(guardian)) << 8) | 1));
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        upgraded.initialize(owner, address(cl8y), address(usdt), treasury, RATE);
    }

    function test_ownerCanAtomicallyUpgradeAndPauseLegacyIntake() public {
        Cl8yOtcLegacy legacy = Cl8yOtcLegacy(
            address(
                new ERC1967Proxy(
                    address(new Cl8yOtcLegacy()),
                    abi.encodeCall(Cl8yOtcLegacy.initialize, (owner, address(cl8y), address(usdt), treasury, RATE))
                )
            )
        );
        Cl8yOtc implementation = new Cl8yOtc();
        vm.prank(owner);
        legacy.upgradeToAndCall(address(implementation), abi.encodeCall(Cl8yOtc.pause, ()));
        Cl8yOtc upgraded = Cl8yOtc(address(legacy));
        assertTrue(upgraded.paused());
        assertEq(upgraded.owner(), owner);
        vm.prank(buyer);
        vm.expectRevert(Cl8yOtc.EnforcedPause.selector);
        upgraded.swap(RATE);
    }

    function test_pausedOwnerUpgradeRecoveryDoesNotEmpowerGuardian() public {
        configureGuardian();
        vm.prank(guardian);
        otc.pause();
        OwnerRecoveryHarness recovery = new OwnerRecoveryHarness();
        vm.prank(owner);
        otc.upgradeToAndCall(address(recovery), "");
        OwnerRecoveryHarness upgraded = OwnerRecoveryHarness(address(otc));
        assertTrue(upgraded.paused());
        assertEq(upgraded.pauseGuardian(), guardian);
        vm.prank(guardian);
        vm.expectRevert(ownerError(guardian));
        upgraded.recoverInventory(guardian, 1e18);
        vm.prank(owner);
        upgraded.recoverInventory(owner, 1e18);
        assertEq(cl8y.balanceOf(owner), 1e18);
        assertEq(cl8y.balanceOf(guardian), 0);
        assertTrue(upgraded.paused());
        vm.prank(owner);
        upgraded.unpause();
        assertFalse(upgraded.paused());
    }
}
