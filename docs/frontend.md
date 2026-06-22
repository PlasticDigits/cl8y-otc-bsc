# Frontend

Static Vite + React SPA for CL8Y OTC swap on BSC.

## Setup

```bash
cd frontend
npm install
npm run dev
```

## Environment

| Variable | Description |
|----------|-------------|
| `VITE_OTC_CONTRACT` | Deployed OTC proxy address |
| `VITE_CL8Y_TOKEN` | CL8Y ERC20 address |
| `VITE_USDT_TOKEN` | USDT ERC20 address |
| `VITE_BSC_RPC_URL` | BSC JSON-RPC URL |
| `VITE_BSC_CHAIN_ID` | `56` mainnet, `97` testnet |
| `VITE_DEV_MODE` | `true` — mock contract/wallet for local testing |
| `VITE_MOCK_OWNER` | Owner address for dev admin unlock |

## Pages

- `/` — Swap UI (connect, balances, rate, USDT → CL8Y)
- `/admin` — Owner-only (not linked); update price & destination, copy OTC address for CL8Y funding

## Wallets

- MetaMask (injected EIP-1193)
- WalletConnect via Reown AppKit

## Design

Cyberminimalist Glass System — dark glass morphism, amber accents, minimal surface area. Secondary info linked in footer.

## Tests

```bash
npm run test        # Vitest unit tests
npm run test:e2e    # Playwright (5 workers)
npm run test:all
```

## Build

```bash
npm run build
```

Output: `frontend/dist/` — deploy to any static host.
