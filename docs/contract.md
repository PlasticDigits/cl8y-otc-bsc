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
| `swap(uint256 usdtAmount)` | Anyone | Swap USDT for CL8Y; USDT sent to destination |
| `updateRate(uint256 newRate)` | Owner | Set USDT base units per whole CL8Y |
| `updateDestination(address)` | Owner | Set USDT forward address |
| `simulateSwap(uint256 usdtIn)` | View | Expected CL8Y output |
| `totalUsdtSpent()` | View | Cumulative USDT from swaps |
| `rate()` | View | Current rate |
| `destination()` | View | USDT destination |

### CL8Y inventory

Anyone can fund CL8Y by transferring ERC20 CL8Y to the contract address.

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
