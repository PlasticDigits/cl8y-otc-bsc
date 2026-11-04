# ADR 0001: Remove catch-all CODEOWNERS

Status: **Accepted** — catch-all delete merged in [#3](https://git.cl8y.com/code/cl8y-otc-bsc/pulls/3);
design docs land on branch `issue/3`. This slice does not deploy
`Cl8yOtc`, change `rate` / `destination` / owner keys, publish the
frontend, or expand CAC deploy/spend/custody policy under
[#297](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/issues/297)
/ agent-control [ADR 0004](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/src/branch/main/docs/adr/0004-autonomy-policy.md).

Date: 2026-09-21

Overview (do not duplicate): [`../README.md`](../README.md#merge-gate-forgejo-main).
Org policy (do not re-implement here):
[cl8y-forgejo#48](https://git.cl8y.com/PlasticDigits/cl8y-forgejo/issues/48),
landed as [cl8y-forgejo#50](https://git.cl8y.com/PlasticDigits/cl8y-forgejo/issues/50),
[cl8y-forgejo docs/INVARIANTS.md](https://git.cl8y.com/PlasticDigits/cl8y-forgejo/src/branch/main/docs/INVARIANTS.md).

No same-repo issue dependencies. Sister CAC
[#429](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/issues/429)
and closed [#388](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/issues/388)
are controller contracts this tree does not edit. Drain must not delete
`CODEOWNERS` as a merge workaround; this designed PR is the allowed
product-tree path (forgejo invariant 8: delete via PR, never direct
`main`).

## Outcome

This repository no longer plants official Forgejo review requests on
every change. Root [`CODEOWNERS`](../../CODEOWNERS) (`.* @code/maintainers`)
is deleted. Copies at `docs/CODEOWNERS` and `.forgejo/CODEOWNERS` stay
absent.

Merge into `main` still requires a pull request (no direct push), live
status `ci/woodpecker/pr/woodpecker`, SHA-pinned `Do: merge`, and never
`force_merge`. Official CODEOWNERS review is not a merge gate.

## Context

Forgejo CODEOWNERS is Go-regexp, not GitHub globs. The file added in
`1429f99` matches every path:

```
.* @code/maintainers
```

Forgejo then requests official review from team `@code/maintainers` on
each PR. With a one-person maintainers team, the author cannot approve
their own pull (422). If `block_on_official_review_requests` is true,
merge POST returns 405. CAC `RECOMMEND: ACCEPT` is not a Forgejo
`APPROVED` review. Grouped drain classifies that as
`DrainSkip::OfficialReview` and does **not** dismiss reviewers, delete
`CODEOWNERS`, or `force_merge` ([#388](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/issues/388)).

cl8y-forgejo#50 already rolled protection on reachable `code/*` and
`PlasticDigits/*` repos. Observed GET for **this** repo (2026-09-21)
matches that contract:

| Flag | Value |
|------|--------|
| `enable_push` | `false` |
| `enable_status_check` | `true` |
| `status_check_contexts` | `ci/woodpecker/pr/woodpecker` |
| `required_approvals` | `0` |
| `block_on_official_review_requests` | `false` |
| `block_on_rejected_reviews` | `true` |

Migrate / `apply_repo_policy.py` no longer plant CODEOWNERS.

The remaining defect in **this** tree is the catch-all file itself.
Occupying [#3](https://git.cl8y.com/code/cl8y-otc-bsc/pulls/3)
(`chore/remove-catchall-codeowners`, `21308af`) already deletes it.
That PR opened while the file was on `main`, so Forgejo already planted
an official `REQUEST_REVIEW` from team `maintainers` (`official: true`)
on the PR. With protection `block_on_official_review_requests=false`,
that leftover request is not a merge block. New PRs after the file is
gone must not get a new official request from this catch-all.

This repo already has `.woodpecker.yml` (merged [#1](https://git.cl8y.com/code/cl8y-otc-bsc/issues/1)).
On occupying #3 the required context `ci/woodpecker/pr/woodpecker` is
**success**; `ci/woodpecker/push/woodpecker` was still **pending**. The
drain comment on #3 (`no occupying job for rebase/fix-pr/CI-wait`) is
the CAC [#429](https://git.cl8y.com/PlasticDigits/cl8y-agent-control/issues/429)
class, not `OfficialReview`. Deleting CODEOWNERS does not mint an
occupying autoland job and does not clear a pending optional push
status.

`.gitlab-ci.yml` is a GitLab leftover and is unused by Forgejo. Open
[#2](https://git.cl8y.com/code/cl8y-otc-bsc/issues/2) (Renovate
configure) is a sibling occupying PR, not a dependency of this delete.

## Non-goals

- PATCH Forgejo branch protection from this repository (admin-only;
  already rolled by cl8y-forgejo#50).
- Add, rewrite, or fake `.woodpecker.yml` / commit statuses (pipeline
  already exists; do not POST synthetic `ci/woodpecker/push`).
- Delete or rewrite `.gitlab-ci.yml`.
- Change `contracts/`, `frontend/`, rate math, token addresses, or
  WalletConnect / owner admin UI.
- Deploy the UUPS proxy, broadcast Foundry scripts, or publish the
  static dApp.
- Dismiss reviewers, `force_merge`, enable direct `main`, drop
  `ci/woodpecker/pr/woodpecker`, or set `enable_push: true`.
- Restore `required_approvals: 1` or `block_on_official_review_requests`.
- Path-specific CODEOWNERS as a substitute catch-all.
- Edit `cl8y-agent-control` (`autonomy.rs`, HMAC, `DrainSkip::OfficialReview`,
  occupying-autoland insert).
- File a founder / `cac-merge-*` card for this ordinary chore.
- Land or rebase occupying [#2](https://git.cl8y.com/code/cl8y-otc-bsc/issues/2).
- Community autoland or fork CI.

## Decision

**Delete the catch-all file. Do not replace it.** Merge authority stays
on Forgejo protection + Woodpecker PR context + (for CAC) tip ACCEPT.
Humans are not pinged by `.* @code/maintainers`.

Keep `block_on_rejected_reviews` (explicit REJECT still blocks). A later
PR that re-adds CODEOWNERS plants requests again but does **not** restore
the official-review merge **block** unless an admin PATCHes protection
(forgejo invariant 9).

Implement lands the file delete on a PR that also preserves this ADR
(agent-control ADR 0005: implementation starts from the approved design
commit). Occupying #3 already has the delete; it is not a second
product change.

## Component / state / interface changes

| Layer | Change |
|-------|--------|
| Git tree | Delete root `CODEOWNERS`. Do not add `docs/CODEOWNERS` or `.forgejo/CODEOWNERS`. |
| Docs | This ADR + merge-gate section in [`docs/README.md`](../README.md). Contract/frontend specs unchanged. |
| HTTP / DB / wallets / BSC | None. No ABI, env keys, or rate change. |
| Forgejo protection JSON | Out of tree. Do not PATCH from implement. |
| CAC | None. After the file is gone, new tips should stop planting official-review leftovers; occupying-job / PR-only-push skip is optional on agent-control (#429). |

No schema, env keys, or public API.

## Affected invariants

| ID | Effect |
|----|--------|
| cl8y-forgejo invariants 2–8 | This slice is the product-tree half of 5+8 (delete catch-all via PR). Protection flags stay 2–7. |
| cl8y-forgejo 9 | Re-adding CODEOWNERS in a later PR is not a merge-block restore. |
| cl8y-forgejo 3 / 7 | Required context stays `ci/woodpecker/pr/woodpecker`. Never `force_merge`. Do not fake statuses. |
| CAC 29 / 67 / #388 | Drain still must not dismiss reviewers or delete CODEOWNERS as a workaround. This PR is the designed delete. `OfficialReview` skip remains valid if some other repo still deadlocks. |
| CAC 57 (missing Woodpecker YAML) | Unchanged and already satisfied here (`.woodpecker.yml` exists). Do not treat CODEOWNERS removal as CI enablement. |
| Product (USDT→CL8Y swap, owner `updateRate` / `updateDestination`, UUPS) | Unchanged. |

## Alternatives

| Option | Why not |
|--------|---------|
| Keep file; operators dismiss the self-request | Status quo. Deadlocks CAC if official-review block returns. Forbidden as drain behavior (#388). |
| Path-specific owners (`contracts/`, `frontend/`) | Still plants official requests on those paths; one-person team still cannot self-approve if official-review block returns. |
| `required_approvals: 1` without CODEOWNERS | Same one-person deadlock. Already 0 on this repo. |
| Protection-only (keep file) | File still plants official `REQUEST_REVIEW` on every PR (noise, leftover class, confusion with a merge gate). Forgejo invariant 5: do both. |
| Direct push delete to `main` | Violates `enable_push: false`. |
| `force_merge` | Forbidden. |
| Wait for CAC #429 first | Orthogonal. Occupying-job skip and optional push pending are controller CI policy, not this plant. |
| Expand `.woodpecker.yml` so push goes green | Out of scope. Do not couple a process-file delete to pipeline design. |

## Complexity added / removed

**Removed:** catch-all official-review plant on every PR; operator dismiss
step for this repo’s self-request deadlock.

**Added:** first repo-native ADR + merge-gate note in the existing
architecture overview (docs only).

Net: one six-line process file gone; no new runtime surface.

## Migration

1. Land this ADR + `docs/README.md` merge-gate section on
   `cac-design-issue-3` (design transport only; not a design-only
   product PR).
2. Implement from the approved design commit: delete root `CODEOWNERS`
   (same diff as `21308af`), keep these docs, open/update occupying #3
   against `main`. Never push `main` directly.
3. Open PRs created while the file existed (#3, and possibly #2) may
   keep a leftover official request. With current protection that is
   not a 405. Do not dismiss reviewers as part of this slice.
4. No database, Coolify, Foundry broadcast, or npm publish.

Idempotent: a second delete is a no-op if the file is already gone.

## Observability

- New PRs: reviews list has no official team `REQUEST_REVIEW` from
  `@code/maintainers` caused by this file.
- Occupying #3: still shows the request planted at open; merge POST
  must not 405 solely for that request given current protection.
- CAC drain skip `official CODEOWNERS review deadlock after
  ACCEPT+green` should stop appearing for **new** tips of this repo.
  Existing skip on #3 (`no occupying job…`) is a different class and
  may persist until #429.
- No application logs, metrics, or `/health` change. No chain events.

## Failure modes

| Mode | Behavior |
|------|----------|
| File deleted, leftover official request on an already-open PR | Not a merge block while `block_on_official_review_requests` is false. Do not `force_merge`. |
| Protection later PATCHed back to official-review true | New plants need a CODEOWNERS file; leftover requests plus that flag can 405 again. Repair is forgejo policy, not an OTC contract/frontend change. |
| Catch-all re-added at root / `docs/` / `.forgejo/` | Plants requests again. Implement check must fail if any of those paths contain a `.*` owner rule. Does not by itself restore the merge **block**. |
| Required `ci/woodpecker/pr/woodpecker` missing or red on the tip | Merge stays blocked on the required status (existing). Do not fake the context. |
| Optional `ci/woodpecker/push/woodpecker` pending/red | Not this ADR. Do not `force_merge`; do not treat as CODEOWNERS. |
| Operator uses `force_merge` to land #3 | Forbidden. |
| Scope creep into Foundry tests, frontend, or GitLab CI port | Out of this ADR; reject in review. |
| Community PR adds CODEOWNERS to “restore review” | Still not a merge gate unless admin PATCHes protection. |
| This slice PATCHes `enable_push: true` | Fail. Unprotected `main`. |
| This slice broadcasts `Deploy.s.sol` or rotates owner | Fail. Out of authority (#297). |

## Ordered implementation slices

1. **Design (this commit)** — ADR 0001 + architecture merge-gate section.
2. **Delete catch-all** — remove root `CODEOWNERS`; confirm no
   `docs/CODEOWNERS` or `.forgejo/CODEOWNERS`. Preserve slice 1 in the
   implement PR (update occupying #3 from the approved design commit).
3. **Verify** — `git ls-files` has no CODEOWNERS; docs still state the
   remaining merge gate; contract/frontend tests not required to change.
4. **Not this issue** — CAC occupying-autoland / PR-only push (#429);
   GitLab CI removal; Renovate #2; contract or frontend product work;
   sibling CODEOWNERS PRs in other `code/*` repos.

**Open same-repo issue dependencies:** none.

**Cross-repo (context, not `DEPS`):** cl8y-forgejo#48/#50 already
shipped protection + “do not plant”; this issue is that rollout’s
per-repo AC5 for `code/cl8y-otc-bsc`.

## Tests

No runtime tests. `forge test` / Vitest / Playwright stay green without
edits.

| ID | Check | Expect |
|----|--------|--------|
| T1 | `git ls-files '*CODEOWNERS' '.forgejo/CODEOWNERS' 'docs/CODEOWNERS'` after implement | Empty |
| T2 | `rg -n '^\\.\\*\\s+@' CODEOWNERS docs/CODEOWNERS .forgejo/CODEOWNERS` | No files / no matches |
| T3 | Docs grep in `docs/README.md` + this ADR | Remaining gate named: no direct `main`, `ci/woodpecker/pr/woodpecker`, no `force_merge` |
| T4 | Diff vs `main` | No `contracts/` or `frontend/` source changes |
| T5 | Protection GET (operator glance, not a merge-required unit test) | `enable_push=false`, official-review false, approvals 0, status context unchanged. Implement must not PATCH even if drift is seen — report, do not “fix” from this repo. |

Do not add a live Forgejo API test to CI (token + network). Do not POST
synthetic commit statuses.

## Rollout

1. Design review of this revision (independent job). This document is
   not approval.
2. Implement PR: design files + CODEOWNERS delete, targeting `main`
   (update occupying #3; do not open a second product PR).
3. Wait for required `ci/woodpecker/pr/woodpecker` on the implement tip
   (already success on `21308af`; re-check after the design-preserving
   update).
4. Merge with `Do: merge` / SHA pin. Never `force_merge`.
5. Confirm a subsequent PR does not auto-request `@code/maintainers`.

No frontend rebuild. No contract deploy. No npm publish.

## Rollback

Restore the previous `CODEOWNERS` blob via a **new PR** (same six lines
from `1429f99`). Do not direct-push `main`. Do not flip protection flags
from this repo as part of rollback. Re-planting the catch-all restores
request noise; it does not by itself restore official-review merge block.

Revert of this ADR alone without restoring the file leaves the tree in
the desired product state (no catch-all) with weaker docs — acceptable
only as a docs revert, not as a merge-gate rollback.

## Integration completion criteria

Done when:

1. `main` has no catch-all CODEOWNERS at the three Forgejo locations.
2. `docs/README.md` still states the remaining merge gate.
3. Implement diff does not change product runtime (`contracts/`,
   `frontend/`).
4. Merge of the implement PR did not use `force_merge` and did not
   dismiss reviewers as a substitute for the delete.
5. Branch protection was not PATCHed by this slice.

Not done when: CAC #429 is unmerged, GitLab CI still exists, or Renovate
#2 is unmerged. Those are other tickets.
