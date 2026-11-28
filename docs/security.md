# PASANAKU — Security model

## Trust boundary

The Anchor program is the financial source of truth. The Express API and Supabase are auxiliary:
they index events and serve profiles/invitations. They hold no wallet keys and cannot sign,
approve or execute financial instructions.

## Invariants enforced on-chain

1. `Group` PDA derives from `["group", group_id]` and stores the creator, mint, decimals and configuration.
2. `Member` PDA derives from `["member", group, wallet]`; duplicate joins fail at account creation.
3. `PreContribution` PDA derives from `["pre_contribution", group, wallet]`; one record per member.
4. `Round` PDA derives from `["round", group, round_number]`; created lazily and distributed at most once.
5. Vault is an ATA whose authority is the `["vault_authority", group]` PDA.
6. Every token movement uses `transfer_checked` with validated mint, decimals, source, destination and authority.
7. Vault withdrawals are signed only with canonical PDA seeds inside program instructions.
8. State transitions are explicit: Created → Filling → Ready → Active → PayoutReady → Completed.
   Cancellation is only legal before Active and leads to individual refunds.
9. Arithmetic uses checked operations. Amounts come from program state, never from the client.
10. Beneficiary comes from the immutable payout order stored in the Group account.

## Backend hardening

- CORS restricted to `CORS_ORIGIN`.
- Zod validation of pubkeys, group ids and invitation codes.
- Service-role Supabase key never sent to clients or logged.
- No endpoint accepts private keys, seed phrases or signing requests.

## Known limitations

- The contract has not been externally audited.
- Blockchain cannot compel future deposits; a member who defaults after receiving a payout cannot
  be penalized in this MVP.
- The test token is not official USDC and has no monetary value.
- Event indexing is eventually consistent; the frontend must read on-chain state for financial truth.
