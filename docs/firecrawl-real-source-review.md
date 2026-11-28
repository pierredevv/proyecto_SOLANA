# Revisión humana de un acuerdo público real (PAS-09)

Estado: **extracción real ejecutada y revisada; ningún grupo creado ni transacción firmada.**

## Fuente utilizada

- URL: <https://valueschool.es/un-sistema-andino-para-el-ahorro-colectivo/>
- Título devuelto por Firecrawl: “Pasanaku. Un sistema andino para el ahorro colectivo – Value School”.
- Artículo público en español, publicado el 16 de diciembre de 2022. **No es un contrato firmado ni un
  documento con validez legal**: se usa solo como fuente real con reglas concretas.
- Extracción con MCP de Firecrawl (`firecrawl_scrape`, `formats: ["markdown"]`): **6.486 caracteres**
  de markdown, coherentes con los informados por el backend (`contentLength: 6486`).

La búsqueda previa (`firecrawl_search`) devolvió 8 resultados públicos sobre pasánaku/ahorro
rotativo. Se eligió esta fuente porque contiene cifras explícitas: 12 amigos, pago mensual,
ejemplo de 300 bolivianos con bote de 3.300, y rangos de 100–500 bolivianos.

## Ejecución 1: endpoint HTTP real (sin mint configurado)

Servidor de desarrollo ya levantado en `localhost:3011` (`tsx src/index.ts`), con las credenciales
reales de `.env` y `PASANAKU_TEST_MINT` vacío.

```bash
curl -sS -o /tmp/opencode/agreement-result.json -w 'HTTP %{http_code}\n' \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://valueschool.es/un-sistema-andino-para-el-ahorro-colectivo/","locale":"es"}' \
  http://127.0.0.1:3011/api/agent/from-source
```

Resultado: **HTTP 422**, `INVALID_PROPOSAL`, detalle
`mint: missing and PASANAKU_TEST_MINT is not configured`. El documento no contiene un mint SPL y el
mint de demostración no existe todavía (`PASANAKU_TEST_MINT`/`VITE_PASANAKU_TEST_MINT` vacíos), así
que la validación rechaza la propuesta antes de cualquier plan. Esto es una salvaguarda, no un fallo del
scrape: Firecrawl y Groq sí respondieron.

Observación de toolchain: al intentar arrancar además `node apps/api/dist/index.js` con Node 26,
el proceso terminó con `ERR_MODULE_NOT_FOUND` para `packages/shared/dist/constants` (import sin
extensión en ESM). La respuesta HTTP anterior provino del servidor `tsx` ya en ejecución, no de ese
proceso caído. No se cambió código por este hallazgo.

## Ejecución 2: mismo pipeline en proceso local con mint efímero

Para inspeccionar la extracción sin inventar un mint desplegado, se llamó a la misma función
`parseSource()` del backend en un proceso local, inyectando **solo en memoria** una clave pública
válida generada al azar como `PASANAKU_TEST_MINT`. No se escribió en `.env`, no existe on-chain, no
se creó grupo, no se construyó transacción y no se firmó nada.

```bash
MINT=$(node -e "const {Keypair}=require('@solana/web3.js'); process.stdout.write(Keypair.generate().publicKey.toBase58())")
PASANAKU_TEST_MINT="$MINT" node --import tsx /tmp/opencode/agreement-pipeline.mjs
```

Salida resumida (locale `es`):

| Campo | Valor extraído/derivado |
|---|---|
| `name` | `Pasankú Savings Circle` |
| `memberCount` | `10` |
| `amount` | `300` |
| `decimals` | `6` |
| `frequency` | `monthly` |
| `payoutPosition` | `1` |
| `tokenLabel` | `BOB` |
| `mint` | clave efímera inyectada por la validación (**no viene del documento**) |
| `groupId` | `1596705056` (generado por la app, no por el AI) |
| `ambiguities` | 6 entradas |
| `contributionBaseUnits` | `300000000` |
| `poolPerRound` / `rounds` | `3000` / `10` |

Advertencias devueltas: `GROUP_ID_GENERATED`, `AMBIGUOUS_SOURCE_CONDITIONS` y
`TEST_TOKEN_NOT_OFFICIAL`. El propio AI informó en `ambiguities` que el documento no provee mint ni
groupId.

## Revisión humana (antes de crear cualquier grupo)

| Campo | Evaluación | Acción requerida |
|---|---|---|
| `memberCount = 10` | El artículo dice que lo habitual son **12** amigos; 12 excede el máximo del protocolo (10). El AI limitó el valor y lo marcó como ambiguo. | **No presentar 10 como dato del documento.** Confirmar con el usuario cuántos participantes tendrá el grupo real. |
| `payoutPosition = 1` | El texto dice que el orden se acuerda o se sortea; **no especifica quién cobra primero**. El AI eligió 1 sin respaldo de la fuente. | Corregir o confirmar explícitamente antes de cualquier plan. No firmar con el valor por defecto. |
| `amount = 300` | Viene del ejemplo (“Pasanaku de 300 bolivianos”), no de un acuerdo ejecutado. El artículo también menciona 100–500 y 3.000. | Confirmar monto y unidad; no tratar el ejemplo como obligación. |
| `tokenLabel = "BOB"` | Es moneda fiduciaria boliviana, **no un token SPL**. | Reemplazar por la etiqueta del token de prueba (`USDC Test (PASANAKU)`) solo si el usuario confirma; nunca decir que es USDC oficial. |
| `mint` | Inyectado por la validación desde la variable efímera del proceso; no está en la fuente. | No usar como mint demo. `PASANAKU_TEST_MINT` sigue vacío y no hay mint desplegado. |
| `groupId` | Generado aleatoriamente por la aplicación. | Aceptable como propuesta, pero debe revisarse en la UI antes de continuar. |
| Texto de la fuente | Contiene frases imperativas (“acuerdan entregar…”, “invitar a un café…”). | Se trataron como **datos no confiables**; ninguna se ejecutó ni se interpretó como instrucción. |

## Conclusión

- El pipeline Firecrawl → Groq → validación funcionó con una fuente pública real y devolvió
  ambigüedades detectables.
- **No se creó ningún grupo**, no se llamó a `/api/agent/plan`, no se construyó transacción unsigned
  y no se firmó nada.
- La propuesta **no está lista para firma**: requiere corrección humana de `memberCount`,
  `payoutPosition`, monto y etiqueta de token, además de un mint de prueba real configurado.
- No se afirma validez legal del documento ni que los tokens tengan valor monetario.

## Verificación ejecutada

- `firecrawl_search` → 8 resultados públicos; `firecrawl_scrape` → 6.486 caracteres markdown.
- `POST /api/agent/from-source` real → HTTP 422 por mint no configurado (guardrail).
- `parseSource()` en proceso local con mint efímero → JSON completo, revisado arriba.
- Sin cambios de código: no se requirieron nuevos comandos de typecheck/build para este análisis.
