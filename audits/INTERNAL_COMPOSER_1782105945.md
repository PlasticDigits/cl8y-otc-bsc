# Internal Security Audit — CL8Y OTC BSC

| Field | Value |
|-------|-------|
| **Auditor** | Composer (Cursor internal review) |
| **Epoch** | `1782105945` |
| **Date** | 2026-06-22 |
| **Repository** | `cl8y-otc-bsc` |
| **Scope** | Full monorepo: smart contracts, frontend dApp, deployment scripts, tests, docs |
| **Commit** | Working tree at audit time |

---

## Executive Summary

`cl8y-otc-bsc` is a **small, intentionally centralized OTC swap system** on BSC. Users swap USDT for CL8Y at an owner-set fixed rate. USDT is forwarded directly to a configurable destination; CL8Y is paid from contract inventory funded by voluntary deposits.

**Components present:** one UUPS-upgradeable Solidity contract (`Cl8yOtc`), a static Vite/React dApp, Foundry deploy script, and documentation.

**Components absent (not in scope of implementation, but requested in audit brief):**
- **Rust server** — none
- **Database** — none (only browser `localStorage` via Zustand persist)
- **Oracles** — none (manual owner-set rate)
- **CI/CD pipelines** — none at repo root
- **Backend API** — none

The dominant risk is **trust in a single EOA owner** who can instantly change rate, redirect USDT, and upgrade contract logic. On-chain swap logic itself is minimal and uses OpenZeppelin primitives correctly for the happy path. Secondary risks concentrate in **frontend integration gaps** (no slippage protection, stale rate display, dev-mode misconfiguration) and **operational security** (no timelock, multisig, pause, or automated security gates).

### Severity Summary

| Severity | Count | Theme |
|----------|-------|-------|
| **Critical** | 1 | Centralized owner + UUPS upgrade can fully compromise user funds |
| **High** | 6 | Rate/destination front-running, dev-mode prod leak, unlimited approval, missing inventory guard in UI |
| **Medium** | 10 | No pause, fee-on-transfer tokens, validation gaps, dependency vulns, test gaps |
| **Low** | 8 | Rounding dust, unused validation, RPC trust, localStorage history |
| **Informational** | 6 | Design choices, missing docs, no CI |

**Contract tests:** 26/26 passing (`forge test`)  
**Frontend unit tests:** 17/17 passing (`vitest`)  
**E2E tests:** 5 scenarios, all dev-mode mocks only  
**Slither:** No High/Medium findings in `Cl8yOtc.sol` itself (63 INFO-level results, mostly OZ library noise)

---

## 1. Methodology

1. **Architecture mapping** — traced data flows from docs, source, and deploy scripts.
2. **Manual code review** — all first-party `.sol`, frontend `src/`, e2e specs, deploy script.
3. **Automated tooling** — `forge test`, `vitest`, `slither`, `npm audit`.
4. **Attack modeling** — DeFi, smart contract, economic, oracle, access control, frontend, and operational vectors.
5. **Test gap analysis** — compared implemented behavior vs test suites.

Tools not run (recommended for future): formal verification, fuzz/invariant testing (`forge test --invariant`), Mythril, `npm audit` in CI, storage-layout diff on upgrades, third-party penetration test.

---

## 2. Architecture & Security Surface Map

### 2.1 System Diagram

```
┌─────────────┐     ERC20 transfer      ┌──────────────────┐
│  Funders    │ ──────────────────────► │  Cl8yOtc (proxy) │
└─────────────┘       CL8Y inventory    │  UUPS upgradeable│
                                        └────────┬─────────┘
┌─────────────┐   swap(USDT)              USDT │ CL8Y
│   Users     │ ───────────────────────────────►│
└─────────────┘                                 │
       ▲                                        ▼
       │                              ┌─────────────────┐
┌──────┴──────┐  ethers.js RPC         │  USDT destination│
│  Frontend   │ ◄────────────────────► │  (owner-set)     │
│  (static)   │                        └─────────────────┘
└─────────────┘
       ▲
┌──────┴──────┐
│ Owner EOA   │  updateRate / updateDestination / upgradeToAndCall
└─────────────┘
```

### 2.2 Complete Security Surface Inventory

Beyond the user-requested areas, the following attack surfaces were identified:

| Surface | Location | Risk |
|---------|----------|------|
| **UUPS proxy upgrade path** | `Cl8yOtc._authorizeUpgrade` | Owner can replace all logic |
| **Initializer / proxy deployment** | `initialize()`, `Deploy.s.sol` | Mis-init bricks or misconfigures contract |
| **ERC20 token assumptions** | `swap()` | Fee-on-transfer, rebasing, malicious callbacks |
| **Owner rate manipulation** | `updateRate()` | Economic griefing, sandwich between UI and tx |
| **Destination redirection** | `updateDestination()` | USDT theft on future swaps |
| **CL8Y inventory funding** | Anyone `transfer` to contract | Griefing via worthless tokens if addresses wrong |
| **Unlimited USDT approval** | `contract.ts:139` | Residual allowance after malicious upgrade |
| **WalletConnect project ID** | `walletconnect.ts:7` | Operational dependency, quota abuse |
| **Dev mode bootstrap** | `App.tsx`, `contract.ts` | Fake swaps/balances if shipped to prod |
| **Hardcoded mainnet fallbacks** | `constants.ts`, `Deploy.s.sol` | Wrong-network misconfiguration |
| **Admin route obscurity** | `/admin` unlinked | Security through obscurity only |
| **localStorage buy history** | `buyHistory.ts` | XSS → history leak (low, no secrets) |
| **Public RPC endpoint** | `VITE_BSC_RPC_URL` | Censorship, stale state, MITM on HTTP |
| **Google Fonts CDN** | `index.html` | Supply chain / privacy |
| **No CSP headers** | static hosting | XSS impact amplification |
| **Playwright dev-only E2E** | `playwright.config.ts` | No regression against real chain |
| **npm transitive deps** | `@reown/appkit`, `viem` chain | 21 reported vulns (1 critical) |
| **Foundry broadcast artifacts** | `broadcast/` (gitignored) | Local metadata leak if committed |
| **Missing SECURITY.md** | repo root | No disclosure process |

---

## 3. Smart Contract Analysis (`Cl8yOtc.sol`)

### 3.1 Design

- **Pattern:** UUPS upgradeable, `OwnableUpgradeable`, `Initializable`
- **Tokens:** Immutable after `initialize` (`cl8y`, `usdt`)
- **Rate:** Owner-mutable, unbounded above zero
- **USDT flow:** `safeTransferFrom(user → destination)` — never held by contract
- **CL8Y flow:** `safeTransfer(contract → user)` from inventory
- **Math:** `cl8yOut = floor(usdtIn * 1e18 / rate)` via `Math.mulDiv`

### 3.2 Access Control Matrix

| Function | Modifier | Enforced On-Chain | Tested |
|----------|----------|-------------------|--------|
| `initialize` | `initializer` | ✅ (once) | Partial |
| `swap` | public | ✅ | ✅ |
| `updateRate` | `onlyOwner` | ✅ | ✅ |
| `updateDestination` | `onlyOwner` | ✅ | ✅ |
| `_authorizeUpgrade` | `onlyOwner` | ✅ | ✅ |
| Fund CL8Y inventory | none (ERC20 transfer) | N/A (by design) | ✅ |

**No roles beyond single owner.** No `Pausable`, no `AccessControl`, no timelock, no multisig.

### 3.3 Positive Security Properties

- Constructor calls `_disableInitializers()` — implementation cannot be initialized directly.
- Zero-address checks on `cl8y_`, `usdt_`, `destination_`, and `rate`.
- `SafeERC20` for token interactions.
- Checks-effects-interactions ordering in `swap` (balance check → USDT out → CL8Y out → state).
- `Math.mulDiv` avoids overflow on multiplication.
- Flooring favors protocol (dust retained in contract).

### 3.4 Smart Contract Findings

#### SC-01 — Centralized owner + UUPS upgrade (Critical)

**Location:** `Cl8yOtc.sol:78-89, 102`

Owner can atomically:
1. Set rate to an arbitrarily high value (e.g. 1000 USDT/CL8Y), making swaps worthless.
2. Redirect all future USDT to an attacker address via `updateDestination`.
3. Upgrade to malicious implementation that drains CL8Y inventory or alters swap logic.

This is **by design** for a "trusted-owner OTC" but is the single largest fund-risk. Users must trust owner key security and intent completely.

**Mitigation:** Multisig owner, timelock on rate/destination/upgrade, on-chain rate bounds, public announcement period.

---

#### SC-02 — No slippage or deadline on `swap` (High)

**Location:** `Cl8yOtc.sol:63-75`

`swap(usdtAmount)` uses `rate` at execution time. Owner (or compromised owner key) can front-run users by raising `rate` between when the user reads the UI and when the transaction mines. User pays same USDT but receives less CL8Y.

**Contract tests:** Not tested.  
**Frontend:** `SwapCard` computes output from cached config (`useOtcConfig`, 10s poll); `simulateSwap` exists but is **not called** before swap.

**Mitigation:** Add `minCl8yOut` and/or `deadline` parameters to `swap`.

---

#### SC-03 — No pause / circuit breaker (Medium)

Cannot halt swaps during incident (compromised owner key mid-upgrade, inventory accounting error, market disruption). Inventory continues depleting at current rate.

---

#### SC-04 — Fee-on-transfer / deflationary USDT (Medium)

**Location:** `Cl8yOtc.sol:70`

`safeTransferFrom(msg.sender, destination, usdtAmount)` assumes `usdtAmount` is received at `destination`. If USDT were fee-on-transfer (BSC USDT is not), destination could receive less while user pays full amount, and `totalUsdtSpent` would over-report.

**Mitigation:** Document assumption (done in `docs/tokens.md`); optionally balance-check destination.

---

#### SC-05 — No reentrancy guard (Low)

`swap` performs external calls before state update (`totalUsdtSpent`). Order is: checks → USDT transfer → CL8Y transfer → state. With standard ERC20s, reentrancy risk is low. Malicious token with callback could reenter; `InsufficientCl8y` check runs before transfers so double-spend of inventory is unlikely but not formally guarded.

**Slither:** No reentrancy flags on `Cl8yOtc.sol`.

**Mitigation:** `nonReentrant` modifier (defense in depth).

---

#### SC-06 — No token recovery (Low / Info)

Accidental USDT sent directly to contract (not via swap) is stuck. CL8Y sent to contract increases inventory (intended). No `rescueERC20` for wrong tokens.

---

#### SC-07 — `initialize` zero `usdt_` not explicitly tested (Low)

**Location:** `Cl8yOtc.sol:49`

Code reverts with `InvalidDestination` for zero `usdt_`, but tests only cover zero `cl8y_` and zero `destination_`.

---

#### SC-08 — Rate unbounded above zero (Medium)

Owner can set `rate = 1` (1 wei USDT per CL8Y), effectively giving away CL8Y at near-zero cost if inventory exists. Conversely, very large rate makes `cl8yOut` round to zero for small inputs (`InvalidAmount`).

---

#### SC-09 — Upgrade storage layout not validated in tests (Medium)

Tests only upgrade to identical implementation. No test for:
- Storage collision with modified layout
- Re-initializer abuse via `upgradeToAndCall` with malicious init data
- Implementation selfdestruct (Solidity 0.8.x deprecated, but upgrade target could be malicious)

---

## 4. DeFi Attack Vectors

| Attack | Applicable? | Assessment |
|--------|-------------|------------|
| **Flash loan price manipulation** | No | No AMM, no oracle, fixed owner rate |
| **Sandwich / MEV on swaps** | Partial | Owner can change rate atomically; users cannot set min output |
| **Liquidity drain** | Yes | CL8Y inventory depletes; no replenishment logic on-chain |
| **Oracle manipulation** | No | No external price feed |
| **Governance attack** | N/A | Single owner, not governance token |
| **Approval hijack** | Yes | Unlimited `MaxUint256` USDT approval to OTC proxy; malicious upgrade could `transferFrom` user |
| **Inflation / mint attack** | No | Contract does not mint CL8Y |
| **Donation attack** | Low | Anyone can send CL8Y; only increases inventory (beneficial) |
| **First depositor / share inflation** | No | Not a vault with shares |
| **Read-only reentrancy** | No | No LP or share price |
| **Cross-contract reentrancy** | Low | Minimal external surface |

---

## 5. Economic & Tokenomic Attacks

### 5.1 Trust Model

Users trust:
1. Owner sets fair `rate` vs market.
2. Owner does not redirect `destination`.
3. Owner does not upgrade to malicious code.
4. Funders voluntarily replenish CL8Y inventory.

`totalUsdtSpent` is **informational only** — not used in logic. No bonding, slashing, or accountability for funders.

### 5.2 Attack Scenarios

| Scenario | Impact | Likelihood |
|----------|--------|------------|
| Owner spikes rate before user tx | User overpays USDT per CL8Y | Medium (requires malicious/compromised owner) |
| Owner drains via destination change | All future USDT to attacker | High impact if key compromised |
| Owner upgrades to drain CL8Y | Inventory stolen | High impact if key compromised |
| Inventory runs dry | Users revert with `InsufficientCl8y` | Operational |
| Below-market rate | CL8Y sold cheap; arbitrageurs profit at funders' expense | Economic |
| Above-market rate | No rational buyers; inventory stuck | Economic |
| Rounding dust accumulation | Negligible CL8Y dust per swap | Low |

### 5.3 Decimal Assumption

Both tokens assumed **18 decimals** (`docs/tokens.md`). BSC USDT (`0x55d3...`) uses 18 decimals on BSC. If tokens were swapped for non-18-decimal assets via upgrade, math would break.

---

## 6. Oracle Manipulation

**Not applicable.** There is no Chainlink, TWAP, or external price oracle. The "oracle" is `rate` set by `onlyOwner`. Manipulation is equivalent to **owner privilege abuse** (see SC-01, SC-02).

If market oracles are added in a future upgrade, this audit scope would need re-evaluation for:
- Stale price feeds
- L2 sequencer uptime
- Multi-oracle aggregation
- Circuit breakers on deviation

---

## 7. Database & Data Leak Analysis

### 7.1 Server Database

**None.** No PostgreSQL, SQLite, Redis, or ORM. No SQL injection surface. No server-side PII storage.

### 7.2 Client-Side Persistence

| Store | Key | Data | Leak Risk |
|-------|-----|------|-----------|
| Zustand persist | `cl8y-otc-bsc-wallet` | `connectionType` only | Low |
| Zustand persist | `cl8y-buy-history` | `txHash`, `cl8yAmount`, `walletAddress`, `timestamp` | Low — XSS could exfiltrate |

**Common database leak patterns (N/A but checked):**
- SQL injection — N/A
- ORM mass assignment — N/A
- Unauthenticated API data export — N/A
- Connection string in repo — N/A
- Backup exposure — N/A
- Log PII leakage — N/A (no server logs)

---

## 8. Rust Server Code

**Not present.** The frontend is a fully client-side SPA communicating with BSC via JSON-RPC (`ethers.js`). No Actix, Axum, Tokio HTTP server, or Rust workspace exists in this repository.

If a Rust indexer, API, or relayer is planned, future audits should cover: authn/z on admin endpoints, rate limiting, input validation, secret management, and chain state verification.

---

## 9. Frontend Security

### 9.1 Wallet Integration

| File | Notes |
|------|-------|
| `services/bsc/wallet.ts` | MetaMask; auto switch/add BSC network |
| `services/bsc/walletconnect.ts` | Reown UniversalConnector |
| `config/walletconnect.ts` | Hardcoded `projectId` |
| `hooks/useWallet.ts` | Balance poll every 30s; `isCorrectNetwork` exposed but **unused in swap UI** |

#### FE-01 — Dev mode in production build (High)

**Location:** `App.tsx:16-46`, `contract.ts:12-131`

If `VITE_DEV_MODE=true` in production:
- Mock balances (5 USDT, 10 CL8Y)
- `executeSwap` returns `MOCK_TX_HASH` without chain interaction
- Users see fake swap success

**E2E explicitly sets** `VITE_DEV_MODE=true` in `playwright.config.ts`.

**Mitigation:** Build-time assertion that fails if `VITE_DEV_MODE=true` in prod; separate build targets.

---

#### FE-02 — Unlimited USDT approval (High)

**Location:** `contract.ts:138-140`

```typescript
const approveTx = await usdt.approve(otcAddress, ethers.MaxUint256);
```

Standard DeFi pattern but broad. If proxy is upgraded maliciously, attacker can drain approved USDT.

**Mitigation:** Approve exact swap amount, or use permit2; revoke after swap.

---

#### FE-03 — Stale rate / no on-chain simulation before swap (High)

**Location:** `SwapCard.tsx:22-24`, `useContract.ts:8-13`

UI computes `cl8yOut` from `config.rate` (10s stale time). Does not call `contractService.simulateSwap` at submit. User-displayed output may differ from execution.

---

#### FE-04 — Swap allowed without inventory check (High)

**Location:** `SwapCard.tsx:26-30`

`canSwap` checks user USDT balance but **not** `otcCl8yBalance >= cl8yOut`. OTC inventory shown as "Max" label only. User gets on-chain revert.

---

#### FE-05 — `validateAddress` unused on admin (Medium)

**Location:** `utils/validation.ts`, `AdminPage.tsx:60-68`

Destination address submitted without `validateAddress` or checksum validation. Invalid addresses fail on-chain but waste gas and confuse users.

---

#### FE-06 — `parseFloat` precision in `parseAmount` (Medium)

**Location:** `format.ts:31-34`

Large or high-precision amounts may lose precision before `Math.floor`. Prefer decimal string parsing (e.g. `ethers.parseUnits`).

---

#### FE-07 — Token address env not cross-checked (Medium)

**Location:** `constants.ts`, `contract.ts:64-80`

`getConfig()` reads on-chain `cl8y()` and `usdt()` but balance reads use `VITE_CL8Y_TOKEN` / `VITE_USDT_TOKEN`. Misconfigured env could show wrong balances while swapping against correct on-chain tokens.

---

#### FE-08 — Wrong network not blocked in UI (Medium)

`isCorrectNetwork` from `useWallet` is never used in `SwapCard` or `AdminPage`. Users on Ethereum mainnet may sign failing txs.

---

#### FE-09 — Admin route security through obscurity (Low)

`/admin` documented as unlinked (`docs/frontend.md`). UI checks `isOwnerWallet` but real protection is on-chain `onlyOwner`. Non-owners see lock screen only.

---

#### FE-10 — WalletConnect broad signing methods (Low)

`walletconnect.ts:44` includes `eth_sign`, `personal_sign`, `eth_signTypedData` — wider than swap requires.

---

#### FE-11 — No Content-Security-Policy (Low)

Static SPA with no CSP in repo. XSS via compromised dependency could access `localStorage` history and wallet provider.

---

## 10. Access Control & Privileges

### 10.1 On-Chain

| Privilege | Holder | Immediate Effect |
|-----------|--------|------------------|
| Set swap rate | Owner | Changes economics for all future swaps |
| Set USDT destination | Owner | Redirects all future USDT |
| Upgrade implementation | Owner | Arbitrary logic change |
| Swap | Any user with USDT + approval | Exchange at current rate |
| Fund CL8Y | Anyone | Increases inventory |

**Ownership transfer:** OpenZeppelin `OwnableUpgradeable` supports `transferOwnership` — not tested, not documented.

### 10.2 Off-Chain / Frontend

| Action | Gate |
|--------|------|
| Admin UI | `isOwnerWallet(address, config.owner)` |
| Swap UI | Wallet connected + balance |
| Deploy script | `OWNER` env var at deploy time |

Deploy script (`Deploy.s.sol`) sets initial owner from `OWNER` env — no multisig enforcement.

---

## 11. Test Coverage Assessment

### 11.1 Smart Contract (`contracts/test/Cl8yOtc.t.sol`)

**26 tests — all passing.**

| Area | Covered | Not Covered |
|------|---------|-------------|
| `initialize` state & defaults | ✅ | Zero `usdt_`, double init, uninitialized proxy |
| `computeCl8yOut` / `simulateSwap` | ✅ | Fuzz inputs |
| `swap` happy path | ✅ | Rate change between simulate and execute |
| `swap` reverts | ✅ Partial | Malicious ERC20, reentrancy |
| `updateRate` / `updateDestination` | ✅ | Extreme rate values, ownership transfer |
| UUPS upgrade | ✅ Basic | Storage layout change, malicious impl |
| Inventory funding | ✅ | — |

**Missing DeFi/attack tests:**
- Reentrancy via malicious token
- Fee-on-transfer USDT mock
- Owner front-running user swap (rate change in same block)
- `upgradeToAndCall` with arbitrary calldata
- Invariant: `totalUsdtSpent` equals sum of swap inputs
- Fuzz: `computeCl8yOut` matches `swap` output for all valid inputs

### 11.2 Frontend Unit Tests

| File | Tests | Coverage |
|------|-------|----------|
| `swap.test.ts` | 13 | Math helpers, `isOwnerWallet` |
| `AdminPage.test.tsx` | 4 | Lock states, copy address (mocked) |

**Not tested:** `contract.ts`, `SwapCard`, `validation.ts`, `format.ts`, wallet hooks, network checks, error paths.

### 11.3 E2E Tests (`frontend/e2e/`)

| Spec | Scenarios | Chain |
|------|-----------|-------|
| `home.spec.ts` | Render, calc, disabled swap | Dev mock |
| `swap.spec.ts` | Mock swap success | Dev mock |
| `admin.spec.ts` | Admin unlocked for mock owner | Dev mock |

**Gaps:**
- No tests against forked BSC or testnet
- No bad-path E2E (rejected swap, wrong network, insufficient inventory)
- No wallet signature flow (real MetaMask)
- No admin update rate/destination tx flow
- Admin locked state for non-owner not E2E tested (only unit test)

### 11.4 Happy vs Bad Path Summary

| Path | Contract Tests | Frontend Unit | E2E |
|------|----------------|---------------|-----|
| Successful swap | ✅ | ❌ | ✅ (mock) |
| Insufficient CL8Y | ✅ | ❌ | ❌ |
| Zero amount | ✅ | ❌ | ❌ |
| No approval | ✅ | ❌ | ❌ |
| Non-owner admin | ✅ | ✅ | ❌ |
| Rate update | ✅ | ❌ | ❌ |
| Destination update | ✅ | ❌ | ❌ |
| Upgrade auth | ✅ | ❌ | ❌ |
| Wrong network | ❌ | ❌ | ❌ |
| Slippage / rate change | ❌ | ❌ | ❌ |

---

## 12. Deployment & Operations

### 12.1 `Deploy.s.sol`

- Hardcodes mainnet CL8Y/USDT addresses
- Reads `OWNER`, `DESTINATION`, `RATE` from environment
- No post-deploy verification script
- No multisig or timelock wiring

### 12.2 CI/CD

**None found** — no `.gitlab-ci.yml`, `.github/workflows/`, or similar.

**Missing automation:**
- `forge test` on every push
- `slither` / storage layout check on contract changes
- `npm audit` / dependency review on frontend changes
- Production build guard against `VITE_DEV_MODE=true`
- Playwright in CI (config supports `CI` env but no pipeline)

### 12.3 Secrets

- `.gitignore` excludes `.env` / `.env.*`
- No private keys in source (verified)
- WalletConnect project ID hardcoded (public identifier, not secret)
- Foundry `broadcast/` gitignored — verify never committed

---

## 13. Dependency & Supply Chain

### 13.1 Smart Contracts

- OpenZeppelin Contracts + Upgradeable (submodules in `contracts/lib/`)
- `forge-std` for testing
- Solidity `^0.8.27`

### 13.2 Frontend (`npm audit`)

**21 vulnerabilities** (3 moderate, 17 high, 1 critical) — primarily transitive via `@reown/appkit`, `viem`, `@coinbase/wallet-sdk`, `@safe-global/*`.

No automated lockfile audit in CI. Recommend `npm audit`, Dependabot/Renovate, and pinning Reown/ethers versions.

---

## 14. Missing Security Features

| Feature | Status | Priority |
|---------|--------|----------|
| Multisig owner | ❌ | Critical |
| Timelock on admin actions | ❌ | High |
| Pause / emergency stop | ❌ | High |
| Slippage protection (`minCl8yOut`) | ❌ | High |
| Swap deadline | ❌ | Medium |
| Rate bounds (min/max) | ❌ | Medium |
| Exact approval (not infinite) | ❌ | Medium |
| On-chain simulation before swap (UI) | ❌ (exists in service, unused) | Medium |
| Network guard in UI | ❌ | Medium |
| `nonReentrant` | ❌ | Low |
| Token rescue (non-CL8Y) | ❌ | Low |
| SECURITY.md / disclosure policy | ❌ | Medium |
| External audit report | ❌ | High (pre-mainnet) |
| CI security gates | ❌ | High |
| CSP headers on hosting | ❌ | Low |
| Upgrade storage layout CI check | ❌ | High |

---

## 15. Consolidated Findings Table

| ID | Severity | Location | Finding |
|----|----------|----------|---------|
| SC-01 | **Critical** | `Cl8yOtc.sol` | Single owner + UUPS upgrade = full fund control; no timelock/multisig |
| FE-01 | **High** | `App.tsx`, `contract.ts` | Dev mode can fake swaps if enabled in production build |
| FE-02 | **High** | `contract.ts:139` | Unlimited USDT approval exposes users to post-upgrade drain |
| FE-03 | **High** | `SwapCard.tsx` | Stale cached rate; no `simulateSwap` before execution |
| SC-02 | **High** | `Cl8yOtc.sol:63` | No `minCl8yOut` / deadline — owner can front-run rate changes |
| FE-04 | **High** | `SwapCard.tsx:26` | Swap enabled without checking OTC CL8Y inventory |
| OPS-01 | **High** | repo | No CI/CD security gates or external audit |
| SC-03 | **Medium** | `Cl8yOtc.sol` | No pause mechanism |
| SC-04 | **Medium** | `Cl8yOtc.sol:70` | Assumes standard ERC20 (no fee-on-transfer handling) |
| SC-08 | **Medium** | `Cl8yOtc.sol:78` | Rate unbounded — economic griefing possible |
| SC-09 | **Medium** | tests | Upgrade storage layout / malicious impl not tested |
| FE-05 | **Medium** | `AdminPage.tsx` | No address validation before destination update |
| FE-06 | **Medium** | `format.ts:31` | `parseFloat` precision loss in amount parsing |
| FE-07 | **Medium** | `constants.ts` | Env token addresses not verified against on-chain config |
| FE-08 | **Medium** | `useWallet.ts` | Wrong network not blocked in swap/admin UI |
| DEP-01 | **Medium** | `package.json` | 21 npm audit vulnerabilities (1 critical) |
| SC-05 | **Low** | `Cl8yOtc.sol:63` | No `nonReentrant` guard |
| SC-06 | **Low** | `Cl8yOtc.sol` | No rescue for accidentally sent tokens |
| SC-07 | **Low** | tests | `initialize` zero `usdt_` not tested |
| FE-09 | **Low** | `/admin` | Admin obscurity only; UI gate is cosmetic |
| FE-10 | **Low** | `walletconnect.ts` | Broad signing method exposure |
| FE-11 | **Low** | hosting | No CSP headers |
| INFO-01 | **Info** | architecture | No Rust server — N/A for server audit |
| INFO-02 | **Info** | architecture | No database — N/A for DB leak audit |
| INFO-03 | **Info** | architecture | No oracle — manual rate only |
| INFO-04 | **Info** | `Cl8yOtc.sol:99` | Flooring rounds in protocol favor |
| INFO-05 | **Info** | e2e | All E2E tests use dev mocks only |
| INFO-06 | **Info** | docs | No SECURITY.md or formal threat model |

---

## 16. Recommendations (Prioritized)

### Before Mainnet / Significant TVL

1. **External professional audit** of `Cl8yOtc` and upgrade process.
2. **Multisig** (e.g. Gnosis Safe) as contract owner.
3. **Timelock** (24–48h) on `updateRate`, `updateDestination`, and upgrades.
4. Add **`minCl8yOut` and `deadline`** to `swap`.
5. **Production build guard** — fail build if `VITE_DEV_MODE=true`.
6. **CI pipeline:** `forge test`, Slither, storage layout diff, `npm audit`, Playwright.

### Short-Term Hardening

7. Use **exact approvals** or reset allowance after swap.
8. Call **`simulateSwap` at submit** and display/min-enforce output.
9. Disable swap when `cl8yOut > otcCl8yBalance`.
10. Wire **`isCorrectNetwork`** into swap and admin flows.
11. Use **`validateAddress`** + `ethers.getAddress` on admin destination input.
12. Replace `parseFloat` with **`ethers.parseUnits`** for amounts.
13. Cross-check env token addresses against on-chain `cl8y()` / `usdt()` on load.

### Contract Enhancements (Optional)

14. `Pausable` emergency stop.
15. On-chain **rate bounds** (`minRate`, `maxRate`).
16. `nonReentrant` on `swap`.
17. Fuzz + invariant tests.
18. Document ownership transfer and upgrade runbook.

---

## 17. Appendix

### A. Files Reviewed

**Contracts:** `contracts/src/Cl8yOtc.sol`, `contracts/test/Cl8yOtc.t.sol`, `contracts/test/MockERC20.sol`, `contracts/script/Deploy.s.sol`, `contracts/foundry.toml`

**Frontend:** `frontend/src/**/*.{ts,tsx}`, `frontend/e2e/*.spec.ts`, `frontend/playwright.config.ts`, `frontend/.env.example`, `frontend/package.json`

**Docs:** `docs/*.md`, `README.md`

### B. Commands Run

```bash
forge test --summary          # 26 passed
npm test -- --run             # 17 passed
slither src/Cl8yOtc.sol       # 0 High/Medium on Cl8yOtc
npm audit                     # 21 vulnerabilities
```

### C. Trust Assumptions (Explicit)

1. Owner key is secure and acts in users' interest.
2. CL8Y and USDT are standard 18-decimal BEP-20 tokens on BSC.
3. Users verify OTC **proxy** address on BscScan before approving USDT.
4. Frontend env (`VITE_OTC_CONTRACT`) matches deployed proxy.
5. Production builds never enable dev mode.
6. RPC provider returns honest chain state.

---

*End of internal audit report.*
