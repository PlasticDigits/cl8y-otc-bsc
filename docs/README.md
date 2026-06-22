# CL8Y OTC Swap — Documentation

Monorepo for a trusted-owner OTC swap on BSC.

## Architecture

```mermaid
flowchart LR
  depositor[Any address] -->|"ERC20 Transfer CL8Y"| contract[OTC Swap Contract]
  user[User] -->|"swap USDT"| contract
  contract -->|"ERC20 Transfer CL8Y"| user
  contract -->|"ERC20 Transfer USDT"| dest[Destination]
  owner[Owner] -->|"updateRate / updateDestination"| contract
  frontend[Static Vite dApp] -->|"ethers read/write"| contract
```

## Folders

- **contracts/** — Foundry UUPS-upgradeable `Cl8yOtc` contract
- **frontend/** — React + Vite static dApp
- **docs/** — This documentation

## Rate math

- `rate` = USDT base units (18 decimals) per 1 whole CL8Y
- Default: `700000000000000000` = 0.70 USDT per CL8Y
- `cl8y_out = floor(usdt_in * 10^18 / rate)`

See [contract.md](contract.md) and [frontend.md](frontend.md) for details.
