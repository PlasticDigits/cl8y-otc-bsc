# Contract Specification

## `Cl8yOtc`

Minimal UUPS-upgradeable OTC swap: users send USDT and receive CL8Y at an owner-set rate.

### Initialize (via proxy)

```solidity
initialize(
  address owner_,
  address cl8y_,      // 0x8F452a1fdd388A45e1080992eFF051b4dd9048d2
  address usdt_,      // 0x55d398326f99059fF775485246999027B3197955
  address destination_,
  uint256 rate_       // 0 = default 0.70 USDT per CL8Y
)
```

### Functions

| Function | Caller | Description |
|----------|--------|-------------|
| `swap(uint256 usdtAmount)` | Anyone, while unpaused | Swap USDT for CL8Y; USDT sent to destination |
| `paused()` | View | Whether new swaps are stopped |
| `pause()` | Owner or configured pause guardian | Stop new swaps; does not grant any other owner power |
| `unpause()` | Owner only | Explicitly resume swaps |
| `pauseGuardian()` | View | Pause-only guardian; zero means disabled |
| `setPauseGuardian(address)` | Owner only | Set, rotate or revoke the guardian (zero revokes) |
| `updateRate(uint256 newRate)` | Owner | Set USDT base units per whole CL8Y |
| `updateDestination(address)` | Owner | Set USDT forward address |
| `simulateSwap(uint256 usdtIn)` | View | Expected CL8Y output |
| `totalUsdtSpent()` | View | Cumulative USDT from swaps |
| `rate()` | View | Current rate |
| `destination()` | View | USDT destination |

### CL8Y inventory

Anyone can fund CL8Y by transferring ERC20 CL8Y to the contract address.
Funding and quotes remain available while paused, as do existing owner-only
configuration and UUPS upgrades. This contract has no direct withdrawal/exit
function; none is introduced by the pause change. Existing owner upgrade
authority remains the recovery route.

The source implementation adds an isolated ERC-7201 namespace rather than
changing the original storage slots or adding an inherited pause base. A
legacy proxy defaults to unpaused with no guardian after a compatible upgrade;
no reinitializer is needed. This describes source capability, not a verified
upgrade or live pause on BSC. See [pause migration and evidence](security-pause-migration.md).

### Build & test

```bash
cd contracts
forge test
```

### Deploy

```bash
export OWNER=0x...
export DESTINATION=0x...
export RATE=0   # optional, 0 uses default 0.70 USDT/CL8Y
forge script script/Deploy.s.sol --rpc-url $BSC_RPC --broadcast
```

Deploys implementation + ERC1967 proxy and calls `initialize`.
