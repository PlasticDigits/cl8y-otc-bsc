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

Merge-gate decision: [ADR 0001](adr/0001-remove-catchall-codeowners.md).

## Folders

- **contracts/** — Foundry UUPS-upgradeable `Cl8yOtc` contract
- **frontend/** — React + Vite static dApp
- **docs/** — This documentation
- **docs/adr/** — Architecture decision records

## Merge gate (Forgejo `main`)

Protected `main` is **not** CODEOWNERS. The standing gate is Forgejo branch
protection owned by [cl8y-forgejo#48](https://git.cl8y.com/PlasticDigits/cl8y-forgejo/issues/48)
/ [docs/INVARIANTS.md](https://git.cl8y.com/PlasticDigits/cl8y-forgejo/src/branch/main/docs/INVARIANTS.md):

- no direct push (`enable_push: false`)
- required status `ci/woodpecker/pr/woodpecker`
- `required_approvals: 0`
- `block_on_official_review_requests: false`
- `block_on_rejected_reviews: true`
- never `force_merge`

This tree must not carry a catch-all `CODEOWNERS` (`.* @code/maintainers`)
at repo root, `docs/`, or `.forgejo/` — that file plants official review
requests on every PR and is not a merge gate. Adding CODEOWNERS in a PR
does not restore the official-review **block** (protection PATCH is
admin-only). CAC still requires tip `RECOMMEND: ACCEPT` plus green
Woodpecker; occupying-job insert for PR-only push is not implemented here
([cl8y-agent-control#429](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/issues/429)).

`.woodpecker.yml` already supplies the required PR context (merged
[#1](https://git.cl8y.com/code/cl8y-otc-bsc/issues/1)). `.gitlab-ci.yml` is a
GitLab leftover and is not this slice. Decision:
[ADR 0001](adr/0001-remove-catchall-codeowners.md).

## Rate math

- `rate` = USDT base units (18 decimals) per 1 whole CL8Y
- Default: `700000000000000000` = 0.70 USDT per CL8Y
- `cl8y_out = floor(usdt_in * 10^18 / rate)`

See [contract.md](contract.md), [pause migration and evidence](security-pause-migration.md)
and [frontend.md](frontend.md) for details.
