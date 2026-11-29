# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Read `AGENTS.md` first.** It is authoritative for file ownership per developer, branch naming (trunk-based, `feature/<user>/<slug>`, no direct pushes to `main`), pinned dependency versions that must not change without approval, the verified project status, and the PR template. Reply to users in Spanish by default.

## Commands

pnpm monorepo (`pnpm@12`). Run from the repo root.

```bash
pnpm install --frozen-lockfile
pnpm typecheck          # shared → web → api, in order
pnpm build              # shared must build before web/api
pnpm dev                # web (Vite) + api (tsx watch) in parallel

# Contract (needs Rust, Solana/Agave CLI, Anchor 0.32.x)
pnpm anchor:build       # anchor build --tools-version v1.57
pnpm idl:sync           # copy target/idl + target/types into packages/shared/src/generated
pnpm test:contract      # anchor:build + anchor test --skip-build (local validator)

# API unit tests (node:test via tsx)
pnpm --filter @pasanaku/api test

# Devnet (blocked until the deployer is funded — see AGENTS.md PAS-01)
pnpm devnet:setup
pnpm demo:devnet        # uses node --env-file=.env
```

IDL drift check used in CI: `pnpm anchor:build && pnpm idl:sync && git diff --exit-code`.

**Single tests:** the Anchor suite (`tests/pasanaku_protocol.ts`) is not mocha — it is a plain script run by `tsx` (see `[scripts] test` in `Anchor.toml`) with a hand-rolled `test(name, fn)` helper and no filter flag. Tests share sequential on-chain state, so isolating one means commenting out others locally. For the API, run one file with `node --import tsx --test <file>` inside `apps/api`.

## Architecture

The blockchain is the only financial source of truth. The backend has no keys and never signs or moves funds.

```text
Wallet ─signs─► apps/web ──► Anchor program (programs/pasanaku_protocol)
                   │             Group / Member / Round / PreContribution PDAs + PDA-owned SPL vault
                   ▼
               apps/api ──► Supabase (profiles, invitations, event index) — auxiliary only
```

- **`programs/pasanaku_protocol`** — Anchor program. One file per instruction in `src/instructions/` (`initialize_group`, `join_group`, `pre_contribute`, `start_group`, `deposit`, `release_payout`, `cancel_group`, `refund_contribution`), account structs in `src/state/`, events in `events.rs`. `release_payout` is permissionless and creates the next round. Business rules: `docs/business-rules.md`.
- **`packages/shared`** — the single contract between the program and both apps: seeds/constants, domain types, PDA derivation helpers (`pdas.ts`), and the generated IDL. `src/generated/**` is produced only by `anchor build` + `pnpm idl:sync` (which also writes a wrapper exporting `PASANAKU_IDL`); never edit it by hand. Any change to accounts/instructions in Rust must be followed by a rebuild + sync, otherwise web/api drift silently.
- **`apps/web`** — React 19 + Vite + Tailwind 4 + Solana Wallet Adapter. Hash-based router hand-written in `src/utils/router.tsx` (no react-router). On-chain calls live in `src/services/solana/` (`program.ts` builds an Anchor `Program` from `PASANAKU_IDL`; `instructions.ts`, `accounts.ts`); REST calls in `src/services/api.ts`. i18n via `src/contexts/I18nContext.tsx` with dictionaries in `src/i18n/{es,en}.ts` — Spanish is the default, every key must exist in both.
- **`apps/api`** — Express 5, ESM (imports use `.js` suffixes). Layering: `routes → controllers → services → repositories (Supabase)`. `services/solanaReader.ts` and `groupIndexer.ts` read chain state; `services/unsignedTransaction.ts` builds **unsigned** transactions where the user's wallet is `feePayer`. The `agent/` module (Groq LLM + Firecrawl) turns natural language or a URL into a group config that the backend revalidates against protocol rules before building an unsigned `initialize_group`; LLM/Firecrawl output is treated as untrusted. Missing API keys → endpoints return `503`.
- **`tests/`** imports PDA helpers directly from `packages/shared/src/pdas`, so seed changes must stay consistent across Rust, shared, and tests.

Demo token is a custom 6-decimal SPL mint labeled "USDC Test (PASANAKU)" — never present it as official USDC.

## Do not

- Edit `packages/shared/src/generated/**`, `target/**`, `.anchor/**`, or `pnpm-lock.yaml` by hand.
- Mix `@solana/web3.js` 2.x/3.x with Anchor 0.32 / Wallet Adapter (pinned to `1.99.0`).
- Claim "deployed", "confirmed" or "tests passed" without running the command; Devnet deploy is still pending.
- Create or reuse a Supabase project other than the dedicated one the user approves.
