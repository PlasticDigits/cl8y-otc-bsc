# Pause-only guardian and upgrade notes

This adds source-level pause controls and local compatibility tests. No chain
transaction, contract deployment, upgrade or guardian enrollment has been
performed. CI is intentionally deferred for this draft publication and is not
reported as passing. Current deployed code, owner and upgrade authority must
be independently verified before any migration or live pause.
Source capability must not be reported as a live pause.

## Scope and roles

Only `swap(uint256)` rejects while paused, before any token transfer, allowance
use or accounting change. Its rate calculation, inventory check, USDT forwarding
destination, CL8Y payout and `totalUsdtSpent` update are otherwise unchanged.

| Caller | Pause intake | Resume | Set/revoke guardian | Rate/destination | UUPS upgrade |
| --- | --- | --- | --- | --- | --- |
| Current owner | Yes | Yes | Yes | Existing rights | Existing rights |
| Configured pause guardian | Yes | No | No | No | No |
| Other callers | No | No | No | No | No |

`paused()`, `pause()` and `unpause()` are public ABI entry points for the future
response adapter. `pauseGuardian()` returns the dedicated role;
`setPauseGuardian(address)` is owner-only and accepts zero to revoke it.
Changing or revoking a guardian never resumes intake. Pause/resume/role changes
emit `Paused`, `Unpaused` and `PauseGuardianUpdated` events. Repeated pause or
resume calls revert; an adapter should check the current state before sending
an incident transaction and must never resume automatically.

Quotes, incoming ERC20 funding, existing owner configuration and owner upgrades
remain callable during a pause. The original contract has no direct withdrawal
or user-exit function, and this change adds none. The recovery test upgrades to
an explicitly **test-only** owner withdrawal harness to demonstrate that a
guardian cannot freeze the existing owner upgrade/recovery authority; that
harness is not production code or a new treasury permission.

The owner is still trusted: an owner can change configuration or upgrade away
from the pause logic. Inherited ownership transfer/renunciation behavior is not
changed. In particular, renouncing ownership removes owner-only recovery and
resume rights; do not confuse a configured guardian with replacement owner
authority. Runtime enrollment must require a distinct guardian signer
(`guardian != owner`) even though the contract setter does not enforce that
separation. Ownership can change later, so adapters must revalidate live owner
and guardian identities before action. If ownership was renounced, recovery
and resume cannot be assumed; keep the deployment/adaptor gate unpassed.

## Storage and initialization

The implementation keeps the original inheritance order and the pinned
OpenZeppelin libraries. No `PausableUpgradeable` base, ordinary state variable,
storage gap or reinitializer is inserted.

Original compiler storage layout is unchanged:

| Field | Slot | Offset |
| --- | --- | --- |
| `cl8y` | 0 | 0 |
| `usdt` | 1 | 0 |
| `destination` | 2 | 0 |
| `rate` | 3 | 0 |
| `totalUsdtSpent` | 4 | 0 |

`bool paused` and `address guardian` use the ERC-7201 namespace
`cl8y.storage.Cl8yOtc.Pause`, at
`0x502a0c6f3ac90cb325a4e81506bbd6ecd5431b4d38f9eba67d2927087f32eb00`.
The derivation is the same double-keccak/256-slot alignment pattern used by the
existing local Ownable namespace. Fresh and compatible upgraded proxies read
the zeroed namespace as unpaused/no guardian; existing initializer ownership
and token/economic state are not touched. The raw-slot test checks the namespace
packing against an independently recomputed formula and verifies that writing
pause/guardian fields leaves all original linear slots unchanged.

The legacy fixture is the exact implementation at repository base
`1ea23e8ea13a999a5916f53bfe5b9b7f588ca4cc`, changing only its contract name to
`Cl8yOtcLegacy` so both versions compile. Tests use the existing dependency
commits, without updating submodules:

- forge-std: `257559546b763ec5fa7371fb77fef9102db86446`.
- OpenZeppelin contracts: `5c70e564370f70647ab55b79508904a039a123f1` (package version 5.6.1).
- OpenZeppelin upgradeable: `c1b1bed19d2727e6ae91e35963ef8896015cd047`.
- Compiler: cached Solc 0.8.27, optimizer enabled, 200 runs; existing Foundry 1.6.0-nightly.

This is compatibility evidence for that source/dependency combination. It does
not establish that a live proxy uses those exact implementations or libraries.

## Migration gates, owned by agents

Before any live action, independently identify BSC chain 56, the exact OTC proxy,
current implementation/code hash, ERC-1967 implementation slot, actual owner,
upgrade path and authorized upgrade authority. Verify deployed storage and
library provenance against the selected baseline; README addresses are not
proof of current ownership. If they differ, stop the migration and investigate
the real version rather than applying this fixture's assumptions.

For a confirmed compatible proxy, the existing owner-only
`upgradeToAndCall(newImplementation, emptyData)` adds the new selectors without
rerunning initialization. An owner can instead encode `pause()` as the upgrade
callback to stop intake atomically with the upgrade; that path is tested. The
owner can then configure a narrowly scoped pause signer, and owner recovery
remains available. These are ABI/design notes, not broadcast instructions or
an operator signing handoff.

Record actual post-state for owner, token addresses, destination, rate, total,
pause status and guardian before considering a live gate passed. Configure a
future adapter with exact chain/proxy/selector/role bounds and transaction
simulation. No owner key, configuration rights, withdrawal right or upgrade
right belongs in the guardian. Keep the live deployment/adaptor issues open
until that evidence exists.

## Focused local checks

Eight role/intake tests passed, including guardian restriction, owner resume,
rotation/revocation, unchanged quotes/funding/configuration, duplicate transition
errors and paused-swap token/allowance/accounting preservation.
Three upgrade/recovery tests passed: populated legacy proxy fields and raw
slots survive upgrade; owner upgrade-plus-pause is atomic; owner upgrade and
test-only recovery work while paused, without empowering the guardian.
Four selected existing tests passed for swap economics, rate math, rate update
and owner upgrade. Compiler storage-layout output matched all five original
fields exactly. No full suite or fuzz campaign was run; focused compilation
took about 1.0–1.5 seconds and each test group finished in milliseconds.

With the pinned submodules available in a normal checkout, reproduction is:

```
timeout 55s forge test --root contracts --offline --threads 2 --match-contract Cl8yOtcPauseRolesTest -vv
timeout 55s forge test --root contracts --offline --threads 2 --match-contract Cl8yOtcPauseUpgradeTest -vv
timeout 55s forge test --root contracts --offline --threads 2 --match-contract Cl8yOtcTest --match-test 'test_swap_success|test_computeCl8yOut_oneCl8yForPointSevenUsdt|test_updateRate_ownerSucceeds|test_upgrade_ownerCanUpgrade' -vv
```

The isolated worktree used read-only absolute CLI remappings to the original
checkout's already present libraries, rather than fetching dependencies or
changing its submodule state. The focused tests and compiler layout comparison
passed locally and received independent source review. CI remains intentionally deferred; verified live
authority and deployment remain separate gates.
