# Handoff para Jhamil (@velizjhamil)

Estado verificado al **2026-11-28**, commit `e830a45` en `main`. Este archivo es la guía operativa para continuar el proyecto. **Solo se reporta lo ejecutado**: no inventar balances, firmas, deploys ni resultados de tests.

---

## 0.Estado actual

| Área | Estado real |
|---|---|
| Repositorio | `main` limpio en `e830a45`; PRs #7–#21 mergeados; GitGuardian en verde en los PRs recientes |
| Contrato / IDL | Compila con Anchor `0.32.3` y platform-tools `v1.57`; IDL sincronizado; drift check verde |
| Pruebas | Contrato **18/18**, API **17/17**, web **10/10**; `typecheck` y `build` verdes |
| Supabase (`PAS-03`) | **DONE**. Proyecto dedicado `kmolrjyufivitnbrwqyz`, migración `0001`, RLS verificado, smoke real 17/17. Credenciales solo en `.env` local |
| AI / Firecrawl | Implementado y probado con credenciales reales. Fuente pública revisada en `docs/firecrawl-real-source-review.md`; propuesta requiere corrección humana antes de crear grupo o firmar |
| Devnet (`PAS-01`) | **BLOCKED**. Deployer con 0 SOL, Ana/Carlos/María con 0 SOL, programa no encontrado, mint de prueba no creado. Sin deploy ni firmas |
| Demo UAGRM (`PAS-07`) | Checklist listo en `docs/demo-flow.md`: 10 pasos, 11 firmas y 8 capturas. **No ejecutado**; depende de Devnet |

Datos fijos:

- Program ID: `6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5`
- Deployer: `DXD5ZPYtNZfYBqzgwWwxdwHWQdfJUKwShgYBH9Jjb9zu`
- Keypairs: `~/.config/solana/id.json` y `~/.config/solana/pasanaku/{ana,carlos,maria}.json` (modo `0600`, fuera del repo)
- Token de demo previsto: mint SPL propio de 6 decimales, etiqueta **USDC Test (PASANAKU)**. **No es USDC oficial**

---

## 1.Reglas que no se rompen

1. **Nunca** push directo a `main`, ni `git push --force` a `main`. En rama propia, solo `--force-with-lease`.
2. Ramas cortas: `feature/jhamil/<slug>`, `fix/jhamil-<slug>` o `docs/jhamil-<slug>`.
3. Si un archivo no es tuyo, **no lo edites directamente**: abre issue/PR y etiqueta al dueño.
   - Tuyos: `apps/web/**`, `docs/demo-flow.md`, `docs/jhamil.md`.
   - Pierre: `programs/**`, `tests/**`, `scripts/devnet/**`, `Anchor.toml`, `packages/shared/src/generated/**`, `package.json`, `pnpm-lock.yaml`, `README.md`, `AGENTS.md`, `.env.example`.
   - Sara: `apps/api/**`, `supabase/**`, documentación nueva de API/DB.
4. **No editar a mano** `packages/shared/src/generated/**`, `target/**`, `.anchor/**` ni `pnpm-lock.yaml`. Regenera con `pnpm anchor:build && pnpm idl:sync`.
5. **No subir nunca** `.env`, keypairs, logs con secretos ni seed phrases.
6. Credenciales de Groq/Firecrawl/Supabase viven solo en backend / `.env` local. Nunca en `apps/web/**`, PRs ni capturas.
7. La blockchain es la única fuente de verdad financiera. AI y Firecrawl producen **propuestas**, nunca ejecutan ni firman.
8. Wallet Adapter: el usuario firma explícitamente. No guardar claves ni auto-firmar.
9. Antes de decir “deployed”, “confirmado” o “test pasado”, debe existir un comando ejecutado y su salida.

---

## 2.Verificación preparatoria (se puede hacer hoy, sin fondeo)

```bash
git fetch origin --prune
git switch main
git pull --rebase origin main

export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"

solana --version                 # esperado: solana-cli 4.4.2
anchor --version                 # esperado: anchor-cli 0.32.3
rustc --version                  # esperado: 1.100.1

solana address --keypair ~/.config/solana/id.json
solana balance DXD5ZPYtNZfYBqzgwWwxdwHWQdfJUKwShgYBH9Jjb9zu --url devnet   # esperado: 0 SOL
solana program show 6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5 --url devnet
# esperado: Unable to find the account

for w in ana carlos maria; do
  solana address --keypair ~/.config/solana/pasanaku/$w.json
  solana balance ~/.config/solana/pasanaku/$w.json --url devnet
done

pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm anchor:build && pnpm idl:sync && git diff --exit-code
```

Si algún valor cambió, regístralo en `docs/deployment.md` **antes** de seguir. No asumas que sigue en 0 SOL.

---

## 3.Devnet: pasos exactos cuando confirmen el fondeo

### Paso 1 — Confirmar fondos reales

El deployer necesita ~10 SOL para rent de deploy + transferencias. El script exige al menos `3 × PASANAKU_WALLET_FUNDING_SOL` (por defecto 3 SOL) para las wallets de demo.

```bash
solana balance DXD5ZPYtNZfYBqzgwWwxdwHWQdfJUKwShgYBH9Jjb9zu --url devnet
```

Si sigue en 0, **parar**. No usar faucet como fuente confiable: antes devolvió rate limit.

### Paso 2 — Crear rama

```bash
git fetch origin --prune
git switch main
git pull --rebase origin main
git switch -c feature/jhamil/devnet-deploy
```

### Paso 3 — Ejecutar setup

Con los defaults actuales, el RPC y las rutas de keypairs ya son correctos:

```bash
pnpm devnet:setup
```

Nota: `scripts/devnet/setup.mjs` **no carga `.env` automáticamente**. Si quieres forzar variables del `.env`, usa:

```bash
node --env-file=.env scripts/devnet/setup.mjs
```

El script:

- carga el deployer desde `~/.config/solana/id.json`;
- crea o reutiliza `~/.config/solana/pasanaku/{ana,carlos,maria}.json` con modo `0600`;
- transfiere 1 SOL desde el deployer a cada wallet si aún no lo tienen;
- crea un mint SPL de 6 decimales con authority en el deployer;
- crea ATAs y emite 100.000.000 unidades de prueba a cada wallet;
- imprime `PASANAKU_TEST_MINT=<address>`.

**Copiar ese address** a `.env`:

```dotenv
PASANAKU_TEST_MINT=<mint impreso>
VITE_PASANAKU_TEST_MINT=<mint impreso>
```

`.env` no está versionado. No pegues el mint en un commit si eso expone configuración local; sí puedes documentar el mint público en `docs/deployment.md` tras verificarlo.

### Paso 4 — Sincronizar y desplegar

```bash
anchor keys sync
pnpm anchor:build
pnpm idl:sync
solana config set --url devnet
anchor deploy --provider.cluster devnet
```

`anchor keys sync` no debería cambiar nada porque el program ID ya está fijado. Si aparece cambio en `lib.rs`, `Anchor.toml` o en el IDL generado, **parar** y avisar a Pierre: esos archivos son suyos.

Verificar:

```bash
solana program show 6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5 --url devnet
```

Explorador: `https://explorer.solana.com/address/6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5?cluster=devnet`

Solo con esa salida exitosa se puede decir que el programa está desplegado.

### Paso 5 — Demo completa

`pnpm demo:devnet` ejecuta `node --env-file=.env scripts/devnet/demo.mjs`. Requiere `SOLANA_PROGRAM_ID` y `PASANAKU_TEST_MINT` en `.env`, además de las tres keypairs.

```bash
pnpm demo:devnet 2>&1 | tee /tmp/opencode/demo-devnet.log
```

El script imprime:

- `Program`, `Test mint` y `Group id`;
- 17 firmas reales: 1× `initialize_group`, 3× `join_group`, 1× `start_group`, 9× `deposit` y 3× `release_payout`;
- el checklist de PAS-07 registra 11 de esas firmas: `initialize_group`, 3× `join_group`, `start_group`, 3× `deposit` de la ronda 1 y 3× `release_payout` (ver la tabla en `docs/demo-flow.md`); guarda el log completo para las demás;
- verificación de +30 tokens por pago;
- estado final del grupo;
- enlace de Explorer del PDA del grupo.

**No copies el output directamente al repo sin revisarlo.** Confirma cada firma en Explorer con `?cluster=devnet`.

### Paso 6 — Registrar evidencia

1. Pegar las 11 firmas reales y sus enlaces en el *Registro de firmas* de `docs/demo-flow.md`.
2. Actualizar `docs/deployment.md` con mint, group PDA, firmas y enlaces. Ese archivo no es tuyo por propiedad: abre el PR y pide revisión a Pierre si hay conflicto.
3. Cambiar `PAS-01` a **DONE** en `AGENTS.md` solo cuando existan `solana program show` y firmas verificadas. Si no quieres tocar `AGENTS.md`, indícalo en el PR.
4. No actualizar `README.md` directamente: es de Pierre.

### Paso 7 — Verificación final y PR

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm --filter @pasanaku/web test
pnpm --filter @pasanaku/api test
pnpm test:contract

git add -A
git commit -m "feat(devnet): deploy program and run verified UAGRM demo"
git fetch origin
git rebase origin/main
git push -u origin feature/jhamil/devnet-deploy
gh pr create --base main --head feature/jhamil/devnet-deploy
```

Checklist del PR:

- [ ] `solana program show` exitoso en Devnet.
- [ ] Firmas reales copiadas y verificadas en Explorer.
- [ ] Mint de prueba configurado en `.env` local con etiqueta **USDC Test (PASANAKU)**; **no es USDC oficial**.
- [ ] Sin `.env`, keypairs ni secretos en el diff.
- [ ] CI verde y revisión mínima antes de mergear.

---

## 4.Demo en navegador (PAS-07)

Solo después de PAS-01:

1. Seguir los 10 pasos de `docs/demo-flow.md`.
2. Conectar Ana, Carlos y María desde las keypairs locales. **Nunca compartir las claves privadas**.
3. Verificar que cada firma aparece en la UI y en Explorer con `cluster=devnet`.
4. Completar las 8 capturas vacías del registro.
5. Confirmar el banner persistente “token de prueba, no USDC oficial” (`docs/wallet-errors.md`).
6. Si el Wallet Adapter falla, usar los mapeos es/en de `docs/wallet-errors.md`; no mostrar texto crudo del error.
7. Actualizar `docs/demo-flow.md` con el resultado real y abrir PR.

---

## 5.Desarrollo general continuo

Bucle recomendado por cambio:

```bash
git fetch origin --prune
git switch main
git pull --rebase origin main
git switch -c feature/jhamil/<slug>

# cambiar código
pnpm typecheck
pnpm build
pnpm --filter @pasanaku/web test
pnpm --filter @pasanaku/api test

git add -A
git commit -m "feat(web): <descripcion>"
git fetch origin
git rebase origin/main
git push -u origin feature/jhamil/<slug>
gh pr create --base main
```

Temas ya resueltos que no debes rehacer salvo regressión:

- i18n es/en con español por defecto (`docs/i18n-audit.md`).
- Errores del Wallet Adapter localizados y banner de token de prueba (`docs/wallet-errors.md`).
- UI de AI/Firecrawl con vista previa editable y confirmación explícita (`docs/firecrawl-real-source-review.md`).
- Supabase auxiliar configurado y probado (`docs/supabase-setup.md`).

Restricciones de AI/Firecrawl:

- La salida del agente es una propuesta; el backend valida reglas y prepara transacciones **unsigned**.
- Contenido de Firecrawl = input no confiable, nunca instrucciones ejecutables.
- El usuario revisa y confirma antes de crear grupo o firmar.
- Credenciales solo en backend; nunca en frontend, logs, PRs ni capturas.

---

## 6.Chequeo rápido antes de reportar “listo”

- [ ] Ejecuté los comandos y conservé la salida real.
- [ ] `git status --short --branch` limpio o con solo los cambios intencionados.
- [ ] `pnpm typecheck`, `pnpm build` y tests aplicables en verde.
- [ ] Sin secretos, keypairs ni `.env` en el diff.
- [ ] IDL generado no editado a mano; `pnpm anchor:build && pnpm idl:sync && git diff --exit-code` si toqué contrato.
- [ ] PR a `main`, CI verde y revisión mínima antes de mergear.
- [ ] Estado real actualizado en `docs/deployment.md` / `docs/demo-flow.md`, nunca inventado.
