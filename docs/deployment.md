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

## Program ID (deployed to Devnet on 2026-11-29)

`XuxrrQPG9KrwEkqux3KoR3saeQKEqHo5e9UkAron1Vw` (regenerated 2026-11-28; replaces the earlier
`6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5`, whose keypair is no longer available).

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

### Chequeo de preparación Devnet (2026-11-28, solo lectura)

No se ejecutó deploy, `devnet:setup`, `demo:devnet` ni ninguna transacción. Solo se consultaron
versiones, balances y la cuenta del programa.

| Comando / dato | Resultado ejecutado |
|---|---|
| `solana --version` | `solana-cli 4.4.2` |
| `anchor --version` | `anchor-cli 0.32.3` |
| `rustc --version` | `1.100.1` |
| `solana address --keypair ~/.config/solana/id.json` | `DXD5ZPYtNZfYBqzgwWwxdwHWQdfJUKwShgYBH9Jjb9zu` |
| `solana balance <deployer> --url devnet` | **0 SOL** |
| `solana program show 6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5 --url devnet` | `Unable to find the account` (aún no desplegado) |
| Ana / Carlos / María en Devnet | `0 SOL` en las tres wallets (`~/.config/solana/pasanaku/`, permisos `0600`) |
| `.env` | `SOLANA_RPC_URL` apunta al RPC oficial de Devnet; `SOLANA_PROGRAM_ID` coincide con el ID esperado; `PASANAKU_TEST_MINT` y `VITE_PASANAKU_TEST_MINT` vacíos |
| `pnpm anchor:build && pnpm idl:sync` | Compila; el IDL generado queda sin cambios. `scripts/sync-idl.mjs` ya no reescribe `syncedAt` si no hay cambios reales, para que el check de deriva de CI sea estable |

`anchor build` emite advertencias de `cfg` (`custom-heap`, `custom-panic`, `anchor-debug`) y avisa de
que `cargo-build-sbf` proviene de la CLI de Solana; ninguna impidió la compilación. No se cambiaron
versiones fijadas.

### Orden de ejecución cuando se confirme el fondeo

1. Fondear el deployer con ~10 SOL (necesita al menos 3× `PASANAKU_WALLET_FUNDING_SOL` para las
   wallets de demo) y verificar `solana balance <deployer> --url devnet` > 0.
2. `pnpm devnet:setup` → copiar el mint impreso a `PASANAKU_TEST_MINT` y `VITE_PASANAKU_TEST_MINT`.
3. `anchor keys sync && pnpm anchor:build && pnpm idl:sync && solana config set --url devnet`.
4. `anchor deploy --provider.cluster devnet` y verificar `solana program show <PROGRAM_ID> --url devnet`.
5. `pnpm demo:devnet` → pegar las 11 firmas reales en el registro de `docs/demo-flow.md` (PAS-07).
6. Actualizar esta sección con mint, grupo, firmas y enlaces de Explorer. Solo entonces PAS-01 pasa a DONE.

### Resultado Devnet (2026-11-29, `PAS-01` DONE)

Ejecutado por @velizjhamil desde WSL Ubuntu (solana-cli 4.4.2, anchor-cli 0.32.3, rustc 1.100.1).
El keypair del programa anterior (`6QyEi…`) no estaba disponible, así que se generó uno nuevo en
`target/deploy/` (fuera de git) y se aplicó `anchor keys sync`.

| Dato | Valor verificado |
|---|---|
| Program ID | `XuxrrQPG9KrwEkqux3KoR3saeQKEqHo5e9UkAron1Vw` |
| Upgrade authority / deployer | `5be7h7BQH5DXzTf18FezcXBnhUgM3PAzrabL1AXFZ3Hn` |
| ProgramData | `5tbYmCnbXCRjKB7o1XuFDFUT9mu9u8JPsvx5eybfWVGD` (382640 bytes, 1.94469004 SOL de rent) |
| Slot del deploy | `527469738` |
| IDL account | `EP8jQTSje6cCgnER4DSZkNS6ZLtgoHhx9CoQtuzZDoML` |
| Mint de prueba (USDC Test (PASANAKU), **no es USDC oficial**) | `4oLiZGnyYZ5UF4QyVYCcD3SkqYMPePhTErqA1bg6VmxL` |
| Ana / Carlos / María | `7FHbcgPwVBCFPE4JdpcWUWDBKUT9H3NQ9mjWA7yRY5xD` / `HfAN6xCgsjwQBm5raqkuY7g7xHWdy2X8afACLbyFmrCw` / `4pDo4xWathk4ApfRTtai1x4zcnigLFLB7ksHrq2WWLVa` |
| Grupo de demo | id `137130787`, PDA `JAjFTQ1mHeHTt6wS5SBCWRzixLuUzTctXvjha8yrY3Cb`, estado final `completed` |

Comandos ejecutados:

1. Balance inicial del deployer: 5.08 SOL.
2. `PASANAKU_WALLET_FUNDING_SOL=0.5 pnpm devnet:setup` (0.5 SOL por wallet en lugar de 1, para que
   el deploy de ~1.95 SOL entrara en el presupuesto). Deployer después: 3.57441288 SOL.
3. `pnpm anchor:build && pnpm idl:sync && anchor deploy --provider.cluster devnet` → `Deploy success`.
4. `solana program show XuxrrQPG9KrwEkqux3KoR3saeQKEqHo5e9UkAron1Vw --url devnet` → owner
   `BPFLoaderUpgradeab1e11111111111111111111111`, authority `5be7h7…`. Deployer después: 1.59224492 SOL.
5. `node scripts/devnet/demo.mjs` con `SOLANA_PROGRAM_ID` y `PASANAKU_TEST_MINT` exportados (equivale a
   `pnpm demo:devnet`) → 17 firmas, +30 tokens verificados en cada pago. Las 17 devolvieron
   `Finalized` con `solana confirm`. Las firmas están en `docs/demo-flow.md`.

Explorer:

- Programa: https://explorer.solana.com/address/XuxrrQPG9KrwEkqux3KoR3saeQKEqHo5e9UkAron1Vw?cluster=devnet
- Grupo: https://explorer.solana.com/address/JAjFTQ1mHeHTt6wS5SBCWRzixLuUzTctXvjha8yrY3Cb?cluster=devnet

Pendiente: ejecución en navegador con capturas (`PAS-07`).
