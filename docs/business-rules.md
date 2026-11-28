# PASANAKU — Business rules

These rules are enforced on-chain. The frontend and backend mirror them for UX and indexing only.

## Group creation

- Any wallet can create a group.
- Group id is unique and part of the `Group` PDA seeds: `["group", group_id]`.
- Capacity is 2–10 members. Contribution amount is a positive integer in raw SPL token units.
- Number of rounds equals capacity. Round pool = `contribution_amount × member_count`.
- Frequency is recorded on-chain but the protocol does not schedule transactions.
- Payout order mode is `JOIN_ORDER`: positions are assigned when wallets join.
- The creator has no special financial privilege.

## Membership

- Joining requires a wallet signature and explicit acceptance (`accepted_conditions = true`).
- One wallet can join a group only once: `["member", group, wallet]` PDA.
- Membership closes at capacity and cannot change after `start_group`.

## Contributions

- `deposit(round)` transfers exactly `contribution_amount` raw units into the PDA-controlled vault ATA.
- A member may deposit once per round (`member.last_contributed_round`).
- Mint, decimals, token program, member, group and round are all validated by the program.
- Round 1 may also be pre-funded with `pre_contribute()` before the cycle starts.

## Custody

- Vault is an Associated Token Account owned by the `["vault_authority", group]` PDA.
- Only the program can sign vault withdrawals, with canonical PDA seeds.
- No backend or creator instruction can withdraw funds.

## Payouts

- `release_payout(round)` is permissionless once the round is complete.
- Beneficiary = `group.payout_order[round - 1]`, validated against the Round account and the destination ATA owner.
- Amount = validated round pool, never a client-provided value.
- A round can be distributed once. After payout the next Round PDA is created and the group advances.

## Completion, cancellation and refunds

- Group completes when all members received their turn. It cannot restart.
- `cancel_group` is only allowed before `start_group` and never moves funds.
- `refund_contribution` is callable by each original pre-contributor after cancellation.
- A started group cannot be cancelled. Incomplete rounds remain blocked forever.

## Risks intentionally out of scope

The protocol does **not** guarantee future contributions, loans, penalties or yields. There is no
recovery mechanism for a member who defaults after receiving a payout. The implementation is
not audited.
