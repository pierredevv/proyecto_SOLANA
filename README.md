# PASANAKU

**Collective Savings Protocol · Save together. Trust the protocol.**

PASANAKU digitaliza el pasanaku boliviano (y, por extensión, tandas, juntas y ROSCAs) como un
protocolo descentralizado sobre Solana. Los grupos aportan tokens SPL a una bóveda controlada por
un PDA; el contrato valida cada aporte y libera el fondo acumulado al beneficiario previsto, sin
administrador central.

> La blockchain es la única fuente de verdad financiera. El backend solo indexa eventos y sirve
> perfiles/invitaciones. El token de la demo es un **mint de prueba**, no USDC oficial.

## Estructura

```text
apps/web                 React + Vite + TypeScript + Tailwind + Wallet Adapter
apps/api                 Express auxiliar + Supabase/PostgreSQL
packages/shared          Tipos, constantes, PDAs e IDL generado
programs/pasanaku_protocol  Programa Anchor (Rust)
tests                    Pruebas de integración Anchor
supabase/migrations      Esquema auxiliar con RLS
docs                     Arquitectura, reglas, seguridad, demo y deployment
```

Antes de contribuir o usar un agente de AI, leer **`AGENTS.md`**: contiene dueños por archivo,
delegación por desarrollador, flujo de ramas/PRs y reglas de verificación.

## Estado del proyecto

| Área | Estado |
|---|---|
| Contrato | Implementado y compilado; Program ID en `docs/deployment.md` |
| Pruebas | **15/15 pruebas Anchor locales ejecutadas y superadas** (ciclo UAGRM + negativas) |
| Frontend | Implementado; `typecheck` y `build` verificados |
| Backend | Auxiliar, sin autoridad financiera; `typecheck` y `build` verificados |
| Devnet | Deploy y demo pendientes de financiamiento del deployer |

## Instalación

```bash
pnpm install
cp .env.example .env
# Completar SOLANA_PROGRAM_ID, VITE_SOLANA_PROGRAM_ID y PASANAKU_TEST_MINT
pnpm anchor:build
pnpm idl:sync
pnpm build
```

Toolchain requerida: Rust `stable`, Solana CLI (Agave) y Anchor CLI `0.32.x`.

## Comandos

| Comando | Descripción |
|---|---|
| `pnpm anchor:build` | Compila el programa y genera IDL/types |
| `pnpm idl:sync` | Copia el IDL generado a `packages/shared` |
| `pnpm test:contract` | Ejecuta pruebas Anchor en validador local |
| `pnpm devnet:setup` | Crea wallets de demo y mint SPL de prueba en Devnet |
| `pnpm demo:devnet` | Ejecuta el ciclo UAGRM completo en Devnet e imprime firmas |
| `pnpm dev` | Levanta frontend y backend |
| `pnpm typecheck` | Verifica TypeScript de todos los paquetes |

## Pruebas

```bash
pnpm anchor:build
pnpm test:contract   # equivalente: build + anchor test --skip-build
```

Resultado ejecutado en este entorno: **15 passed, 0 failed**. Incluye creación, membresía,
start, depósitos válidos e inválidos, payouts de 30 tokens, prevención de pago duplicado,
finalización, cancelación/reembolsos y bloqueo de retiro directo desde la bóveda.

## Demo UAGRM

3 participantes · 10 tokens de prueba por ronda · 3 rondas · 30 tokens por pago · 90 tokens
movilizados. Orden: Ana → Carlos → María. Ver `docs/demo-flow.md`.

## Seguridad

Contrato **no auditado**. El protocolo no garantiza aportes futuros, no otorga crédito, no aplica
penalizaciones y no ofrece rendimientos. Ver `docs/security.md` y `docs/business-rules.md`.

## Licencia

Uso interno para hackathon. Sin garantía de ningún tipo.
