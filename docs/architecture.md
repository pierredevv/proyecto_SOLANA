# PASANAKU — Architecture

```text
Wallet (user)
   │ signs transactions
   ▼
React / Vite frontend ──► Anchor program (Solana Devnet)
   │                          │  Group / Member / Round / PreContribution PDAs
   │ reads auxiliary data     │  PDA-controlled SPL vault
   ▼                          ▼
Express API ──► Supabase/PostgreSQL      Solana RPC + Explorer
(profiles, invitations, event index)     (financial source of truth)
```

## Monorepo

- `apps/web` — React + Vite + TypeScript + Tailwind + Wallet Adapter.
- `apps/api` — Express auxiliary API; never a signer or custodian.
- `packages/shared` — constants, domain types, PDA helpers and the generated Anchor IDL.
- `programs/pasanaku_protocol` — Rust/Anchor program.
- `tests` — Anchor TypeScript integration tests.
- `supabase/migrations` — auxiliary schema with RLS.
- `docs` — architecture, rules, security, demo and deployment notes.

## IDL flow

`anchor build` → `target/idl/pasanaku_protocol.json` + `target/types/pasanaku_protocol.ts`
→ `pnpm idl:sync` → `packages/shared/src/generated`. Both apps import from `@pasanaku/shared`,
so there is a single generated schema contract.

## Program instructions

| Instruction | Purpose |
|---|---|
| `initialize_group` | Create group PDA and vault ATA |
| `join_group` | Register wallet and assign payout position |
| `pre_contribute` | Optional pre-start contribution, refundable |
| `start_group` | Freeze membership, create round 1, credit prefunds |
| `deposit` | Exact SPL contribution for the current round |
| `release_payout` | Permissionless payout to the scheduled beneficiary; creates next round |
| `cancel_group` | Cancel only before start; no funds moved |
| `refund_contribution` | Individual refund after cancellation |

## Events

`GroupCreated`, `MemberJoined`, `GroupStarted`, `ContributionDeposited`,
`PreContributionDeposited`, `PayoutReleased`, `GroupCompleted`, `GroupCancelled`,
`ContributionRefunded`.
