# Deployment (Solana Devnet)

## 1. Toolchain

```bash
rustup toolchain install stable
sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"
cargo install anchor-cli --version 0.32.3 --locked
solana --version
anchor --version
```

## 2. Keypairs

Never commit keypairs. The deployer keypair lives at `~/.config/solana/id.json` (outside the repo).
Demo wallets and test mint authority live at `~/.config/solana/pasanaku/` with mode `0600`.

## 3. Test mint

```bash
cp .env.example .env
pnpm install
# Fund the deployer wallet on Devnet first (~10 SOL recommended: deploy rent + 3 demo wallets).
pnpm devnet:setup
```

`pnpm devnet:setup` reads `DEPLOYER_KEYPAIR_PATH` (default `~/.config/solana/id.json`) and funds
Ana, Carlos and María by normal transfers, so it does not depend on the Devnet faucet. It prints a
mint address; configure `PASANAKU_TEST_MINT` and `VITE_PASANAKU_TEST_MINT`. This mint is a **test
asset with no value**; it is not official USDC.

## 4. Program

```bash
anchor keys sync          # writes program id into lib.rs / Anchor.toml
pnpm anchor:build
pnpm idl:sync
solana config set --url devnet
anchor deploy --provider.cluster devnet
```

Record the resulting Program ID in `Anchor.toml`, `.env`, `VITE_SOLANA_PROGRAM_ID` and the README.

## 5. Verification

- `solana program show <PROGRAM_ID> --url devnet`
- `solana account <VAULT_ATA> --url devnet` → owner must be the vault-authority PDA.
- Explorer: `https://explorer.solana.com/address/<PROGRAM_ID>?cluster=devnet`
- Execute the full UAGRM demo with `pnpm demo:devnet` and copy the payout signatures into the README.

## Program ID (generated, deployment still pending verification)

`6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5`

The keypair is at `target/deploy/pasanaku_protocol-keypair.json` and is **not** committed.
`anchor keys sync` already wrote this ID into `lib.rs`, `Anchor.toml` and `.env.example`.

## Status

Verificado en este entorno:

- Rust stable, Solana CLI y Anchor 0.32.3 instalados.
- `pnpm anchor:build --tools-version v1.57` completado y `.so` generado.
- `pnpm idl:sync`, `pnpm typecheck` y `pnpm build` completados.
- Pruebas Anchor locales: **18 passed, 0 failed** (incluye cancelación no autorizada, orden de
  payout inválido y prefund inválido).
- `pnpm devnet:setup` probado contra un validador local: crea wallets, transfiere SOL y emite un mint SPL de 6 decimales.

Pendiente: deploy y demo en Devnet. El deployer `DXD5ZPYtNZfYBqzgwWwxdwHWQdfJUKwShgYBH9Jjb9zu`
tiene 0 SOL y el faucet de Devnet devolvió rate limit. No hay firmas de rede confirmadas todavía.

Fill the deployment result and transaction signatures only after the steps above were actually
executed. Do not claim deployment or confirmed transactions before verifying them on Devnet.
