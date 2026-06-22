// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {Cl8yOtc} from "../src/Cl8yOtc.sol";

contract DeployScript is Script {
  address constant CL8Y = 0x8F452a1fdd388A45e1080992eFF051b4dd9048d2;
  address constant USDT = 0x55d398326f99059fF775485246999027B3197955;

  function run() external {
    address owner = vm.envAddress("OWNER");
    address destination = vm.envAddress("DESTINATION");
    uint256 rate = vm.envOr("RATE", uint256(0));

    vm.startBroadcast();

    Cl8yOtc implementation = new Cl8yOtc();
    bytes memory initData = abi.encodeCall(
      Cl8yOtc.initialize,
      (owner, CL8Y, USDT, destination, rate)
    );
    ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);

    vm.stopBroadcast();

    console2.log("Implementation:", address(implementation));
    console2.log("Proxy:", address(proxy));
  }
}
