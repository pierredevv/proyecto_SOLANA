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
| Pruebas | **18/18 pruebas Anchor locales ejecutadas y superadas** (ciclo UAGRM + negativas) |
| Frontend | Implementado; `typecheck` y `build` verificados |
| Backend | Auxiliar, sin autoridad financiera; `typecheck` y `build` verificados |
| Devnet | Deploy y demo pendientes de financiamiento del deployer |
| AI / Firecrawl | Implementado, verificado con credenciales reales y mergeado en `main` vía PRs [#7](https://github.com/pierredevv/proyecto_SOLANA/pull/7) (backend), [#8](https://github.com/pierredevv/proyecto_SOLANA/pull/8) (frontend) y [#9](https://github.com/pierredevv/proyecto_SOLANA/pull/9) (documentación). Prueba con fuente pública documentada en `docs/firecrawl-real-source-review.md` |
| Supabase | Proyecto dedicado configurado y probado: migración aplicada, RLS verificado y smoke de API **17/17** con service role solo en `.env` local. Detalle en `docs/supabase-setup.md` |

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

Resultado ejecutado en este entorno: **18 passed, 0 failed**. Incluye creación, membresía,
start, depósitos válidos e inválidos, payouts de 30 tokens, prevención de pago duplicado,
finalización, cancelación/reembolsos y bloqueo de retiro directo desde la bóveda. Las pruebas
negativas adicionales cubren cancelación por un no-creador (`UnauthorizedCreator`), orden de
payout invertido al iniciar (`InvalidPayoutOrder`) y prefund inválido (`InvalidGroupState` /
`InvalidMint`).

## Demo UAGRM

3 participantes · 10 tokens de prueba por ronda · 3 rondas · 30 tokens por pago · 90 tokens
movilizados. Orden: Ana → Carlos → María. Ver `docs/demo-flow.md`.
Handoff operativo para continuar Devnet y el desarrollo general: `docs/jhamil.md`.

## PASANAKU AI y PASANAKU Intelligence

Tres capacidades forman un solo producto: el protocolo on-chain guardian de las reglas, un asistente
que ayuda a interactuar con esas reglas y Firecrawl que convierte acuerdos externos en configuraciones
estructuradas. El protocolo y las transacciones verificables siguen siendo la prioridad; AI y
Firecrawl no sustituyen ni simulan el estado on-chain.

### Configuración (credenciales solo en backend)

Añadir a `.env` en la raíz, nunca al frontend:

```bash
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_API_URL=https://api.groq.com/openai/v1
FIRECRAWL_API_KEY=
FIRECRAWL_API_URL=https://api.firecrawl.dev/v2
```

Sin keys los endpoints responden `503` con un mensaje claro. La interfaz no recibe credenciales.

### Endpoints

| Endpoint | Función |
|---|---|
| `POST /api/agent/parse` | Lenguaje natural → configuración validada |
| `POST /api/agent/from-source` | URL pública → Firecrawl → texto no confiable → JSON validado |
| `POST /api/agent/plan` | Configuración validada → transacción `initialize_group` **sin firmar** + efectos |
| `GET /api/agent/groups/:groupId` | Estado real on-chain del grupo, ronda, miembros y aportes pendientes |

El backend revalida cada campo del modelo contra las reglas del protocolo, calcula aportes, pozo por
ronda y número de rondas con valores validados, y deriva las PDAs desde el IDL. La wallet del usuario
es el `feePayer` y `requiresExplicitConfirmation: true`: el backend nunca firma ni mueve fondos.
El endpoint de estado decodifica las cuentas `Group`, `Round`, `Member` y `PreContribution` con el IDL
generado; `read.signature` es `null` porque una lectura no es una transacción, y
`lastGroupTransactionSignature` es la última firma real que tocó el grupo. Ver `apps/api/README.md`.

### Flujo en la interfaz

`Asistente IA` en la navegación → pedido o URL → propuesta editable → revisión de efectos →
confirmación explícita → firma en la wallet. El checklist manual de ejecución (pasos, registro de 11
firmas y 8 capturas) está en `docs/demo-flow.md`; **no ha sido ejecutado** y depende de `PAS-01`.

### Pruebas y estado real

```bash
pnpm --filter @pasanaku/api test
```

Resultado ejecutado: **17 passed, 0 failed** con mocks, una transacción unsigned real construida
contra RPC de Devnet, decodificación real de cuentas con el IDL generado y smoke tests HTTP de las
rutas auxiliares. La auditoría i18n de la web se documenta en `docs/i18n-audit.md`:

```bash
pnpm --filter @pasanaku/web typecheck
pnpm --filter @pasanaku/web test
```

Resultado ejecutado: **10 passed, 0 failed**; paridad es/en (316 claves por idioma), español por
defecto, etiquetas de los 7 estados on-chain traducidas y clasificación localizada de errores de
wallet con banner de token de prueba en todas las rutas (`docs/wallet-errors.md`). No se conectó una
wallet real ni se capturaron pantallas. Con credenciales reales en `.env` también se verificó:

- `POST /api/agent/parse` con Groq → **200**; grupo de 5 personas, aporte 20, frecuencia mensual,
  posición 3, pozo 100 y 5 rondas derivados en backend.
- MCP de Firecrawl conectado: búsqueda de noticias de IA → 5 resultados; scrape del primer
  resultado (RFI) → 200 y 13.758 caracteres de markdown.
- La cuenta de Groq no tiene `llama-3.3-70b-versatile`; en `.env` se usa
  `GROQ_MODEL=openai/gpt-oss-120b`, comprobado con JSON mode.

El parse real primero devolvió 422 porque `PASANAKU_TEST_MINT` está vacío: el mint de prueba aún no
se creó (Devnet sigue bloqueado). Para la prueba se usó un mint público temporal y `.env` fue
restaurado; **no se afirma que exista el mint demo**. La extracción con una fuente pública real
(artículo sobre pasánaku, 6.486 caracteres vía Firecrawl) sí se ejecutó y se revisó en
`docs/firecrawl-real-source-review.md`: el endpoint devolvió 422 por el mint ausente y, con un mint
efímero en memoria, la propuesta expuso ambigüedades (12 participantes del texto vs. 10 permitidos,
posición de pago no especificada, monedas fiduciarias vs. token SPL). **No se creó grupo ni se firmó
nada**; la propuesta requiere corrección humana antes de cualquier plan.

La lectura de estado on-chain (issue [#10](https://github.com/pierredevv/proyecto_SOLANA/issues/10))
sí fue verificada en un **validador local**: se desplegó el programa, se creó un grupo con dos
miembros, se registró un prefund, se inició el ciclo y se hizo un depósito. Luego
`GET /api/agent/groups/777` devolvió **HTTP 200** con `status: "PayoutReady"`, ronda 1,
beneficiario real, miembros, prefund consumido y `lastGroupTransactionSignature` real. Los casos
sin grupo y con `groupId` inválido devolvieron **404** y **400**. Esto **no** implica deploy en
Devnet.

### Tracks de hackathon

Los tracks objetivo se documentan en `AGENTS.md`, sección 9. No asumir que los premios son
acumulables ni afirmar elegibilidad sin verificar las reglas oficiales. No presentar documentos
externos como legalmente verificados.

## Seguridad

Contrato **no auditado**. El protocolo no garantiza aportes futuros, no otorga crédito, no aplica
penalizaciones y no ofrece rendimientos. Ver `docs/security.md` y `docs/business-rules.md`.

## Licencia

Uso interno para hackathon. Sin garantía de ningún tipo.
