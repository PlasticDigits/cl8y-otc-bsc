// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {Cl8yOtc} from "../src/Cl8yOtc.sol";
import {MockERC20} from "./MockERC20.sol";

contract Cl8yOtcTest is Test {
    Cl8yOtc public otc;
    MockERC20 public cl8y;
    MockERC20 public usdt;

    address public owner = makeAddr("owner");
    address public destination = makeAddr("destination");
    address public user = makeAddr("user");
    address public stranger = makeAddr("stranger");

    uint256 public constant RATE = 7e17; // 0.70 USDT per 1 CL8Y

    function setUp() public {
        cl8y = new MockERC20("CL8Y", "CL8Y", 18);
        usdt = new MockERC20("USDT", "USDT", 18);

        Cl8yOtc implementation = new Cl8yOtc();
        bytes memory initData =
            abi.encodeCall(Cl8yOtc.initialize, (owner, address(cl8y), address(usdt), destination, RATE));
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        otc = Cl8yOtc(address(proxy));

        cl8y.mint(address(otc), 100e18);
        usdt.mint(user, 100e18);
    }

  // ============ initialize ============

    function test_initialize_setsState() public view {
        assertEq(otc.owner(), owner);
        assertEq(address(otc.cl8y()), address(cl8y));
        assertEq(address(otc.usdt()), address(usdt));
        assertEq(otc.destination(), destination);
        assertEq(otc.rate(), RATE);
        assertEq(otc.totalUsdtSpent(), 0);
    }

    function test_initialize_defaultRate() public {
        Cl8yOtc implementation = new Cl8yOtc();
        bytes memory initData = abi.encodeCall(
            Cl8yOtc.initialize, (owner, address(cl8y), address(usdt), destination, uint256(0))
        );
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        Cl8yOtc fresh = Cl8yOtc(address(proxy));
        assertEq(fresh.rate(), 7e17);
    }

    function test_initialize_revertsZeroCl8y() public {
        Cl8yOtc implementation = new Cl8yOtc();
        bytes memory initData =
            abi.encodeCall(Cl8yOtc.initialize, (owner, address(0), address(usdt), destination, RATE));
        vm.expectRevert(Cl8yOtc.InvalidDestination.selector);
        new ERC1967Proxy(address(implementation), initData);
    }

    function test_initialize_revertsZeroDestination() public {
        Cl8yOtc implementation = new Cl8yOtc();
        bytes memory initData =
            abi.encodeCall(Cl8yOtc.initialize, (owner, address(cl8y), address(usdt), address(0), RATE));
        vm.expectRevert(Cl8yOtc.InvalidDestination.selector);
        new ERC1967Proxy(address(implementation), initData);
    }

  // ============ computeCl8yOut / simulateSwap ============

    function test_computeCl8yOut_oneCl8yForPointSevenUsdt() public view {
        assertEq(otc.computeCl8yOut(RATE, RATE), 1e18);
    }

    function test_computeCl8yOut_tenCl8yForSevenUsdt() public view {
        assertEq(otc.computeCl8yOut(7e18, RATE), 10e18);
    }

    function test_computeCl8yOut_floorsRemainder() public view {
        uint256 usdtIn = 71e16; // 0.71 USDT
        uint256 expected = (usdtIn * 1e18) / RATE;
        assertEq(otc.computeCl8yOut(usdtIn, RATE), expected);
        assertEq(expected, 1014285714285714285);
    }

    function test_computeCl8yOut_zeroInput() public view {
        assertEq(otc.computeCl8yOut(0, RATE), 0);
    }

    function test_computeCl8yOut_revertsZeroRate() public {
        vm.expectRevert(Cl8yOtc.InvalidRate.selector);
        otc.computeCl8yOut(1e18, 0);
    }

    function test_simulateSwap_matchesCompute() public view {
        uint256 usdtIn = 7e18;
        assertEq(otc.simulateSwap(usdtIn), otc.computeCl8yOut(usdtIn, RATE));
    }

  // ============ swap ============

    function test_swap_success() public {
        uint256 usdtIn = RATE;
        uint256 cl8yOut = 1e18;

        vm.startPrank(user);
        usdt.approve(address(otc), usdtIn);
        vm.expectEmit(true, false, false, true);
        emit Cl8yOtc.Swapped(user, usdtIn, cl8yOut);
        otc.swap(usdtIn);
        vm.stopPrank();

        assertEq(cl8y.balanceOf(user), cl8yOut);
        assertEq(usdt.balanceOf(destination), usdtIn);
        assertEq(usdt.balanceOf(address(otc)), 0);
        assertEq(cl8y.balanceOf(address(otc)), 100e18 - cl8yOut);
        assertEq(otc.totalUsdtSpent(), usdtIn);
    }

    function test_swap_multipleIncrementsTotal() public {
        vm.startPrank(user);
        usdt.approve(address(otc), type(uint256).max);

        otc.swap(RATE);
        otc.swap(RATE);
        vm.stopPrank();

        assertEq(otc.totalUsdtSpent(), 2 * RATE);
        assertEq(cl8y.balanceOf(user), 2e18);
    }

    function test_swap_revertsInsufficientCl8y() public {
        cl8y.mint(address(otc), 0);
        // drain existing inventory
        vm.prank(owner);
        // transfer all cl8y out manually - we need to reduce balance
        // cl8y balance is 100e18, user wants 1e18 - actually let's drain via another swap first
        // Simpler: deploy fresh with 0 inventory
        Cl8yOtc implementation = new Cl8yOtc();
        bytes memory initData =
            abi.encodeCall(Cl8yOtc.initialize, (owner, address(cl8y), address(usdt), destination, RATE));
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        Cl8yOtc emptyOtc = Cl8yOtc(address(proxy));

        vm.startPrank(user);
        usdt.approve(address(emptyOtc), RATE);
        vm.expectRevert(Cl8yOtc.InsufficientCl8y.selector);
        emptyOtc.swap(RATE);
        vm.stopPrank();
    }

    function test_swap_revertsZeroAmount() public {
        vm.prank(user);
        vm.expectRevert(Cl8yOtc.InvalidAmount.selector);
        otc.swap(0);
    }

    function test_swap_minimumUsdtProducesCl8y() public {
        // 1 wei USDT still yields 1 wei CL8Y at this rate
        vm.startPrank(user);
        usdt.approve(address(otc), 1);
        otc.swap(1);
        vm.stopPrank();
        assertEq(cl8y.balanceOf(user), 1);
    }

    function test_swap_revertsWithoutApproval() public {
        vm.prank(user);
        vm.expectRevert();
        otc.swap(RATE);
    }

  // ============ updateRate ============

    function test_updateRate_ownerSucceeds() public {
        uint256 newRate = 8e17;
        vm.prank(owner);
        vm.expectEmit(false, false, false, true);
        emit Cl8yOtc.RateUpdated(newRate);
        otc.updateRate(newRate);
        assertEq(otc.rate(), newRate);
    }

    function test_updateRate_nonOwnerReverts() public {
        vm.prank(stranger);
        vm.expectRevert();
        otc.updateRate(8e17);
    }

    function test_updateRate_zeroReverts() public {
        vm.prank(owner);
        vm.expectRevert(Cl8yOtc.InvalidRate.selector);
        otc.updateRate(0);
    }

  // ============ updateDestination ============

    function test_updateDestination_ownerSucceeds() public {
        address newDest = makeAddr("newDest");
        vm.prank(owner);
        vm.expectEmit(true, false, false, false);
        emit Cl8yOtc.DestinationUpdated(newDest);
        otc.updateDestination(newDest);
        assertEq(otc.destination(), newDest);
    }

    function test_updateDestination_nonOwnerReverts() public {
        vm.prank(stranger);
        vm.expectRevert();
        otc.updateDestination(makeAddr("newDest"));
    }

    function test_updateDestination_zeroReverts() public {
        vm.prank(owner);
        vm.expectRevert(Cl8yOtc.InvalidDestination.selector);
        otc.updateDestination(address(0));
    }

    function test_swap_usesUpdatedDestination() public {
        address newDest = makeAddr("newDest");
        vm.prank(owner);
        otc.updateDestination(newDest);

        vm.startPrank(user);
        usdt.approve(address(otc), RATE);
        otc.swap(RATE);
        vm.stopPrank();

        assertEq(usdt.balanceOf(newDest), RATE);
        assertEq(usdt.balanceOf(destination), 0);
    }

  // ============ upgrade ============

    function test_upgrade_ownerCanUpgrade() public {
        Cl8yOtc newImpl = new Cl8yOtc();
        vm.prank(owner);
        otc.upgradeToAndCall(address(newImpl), "");
        assertEq(otc.rate(), RATE);
    }

    function test_upgrade_nonOwnerReverts() public {
        Cl8yOtc newImpl = new Cl8yOtc();
        vm.prank(stranger);
        vm.expectRevert();
        otc.upgradeToAndCall(address(newImpl), "");
    }

  // ============ inventory funding ============

    function test_anyoneCanFundCl8yInventory() public {
        address funder = makeAddr("funder");
        cl8y.mint(funder, 50e18);
        vm.prank(funder);
        cl8y.transfer(address(otc), 50e18);
        assertEq(cl8y.balanceOf(address(otc)), 150e18);
    }
}
