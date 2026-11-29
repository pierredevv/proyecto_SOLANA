# PASANAKU API

## Estado on-chain del agente

`GET /api/agent/groups/:groupId` devuelve el estado **real** de un grupo leyendo y decodificando
cuentas de Solana con el IDL generado (`@pasanaku/shared`). No consulta Supabase, no usa la salida
del modelo como estado y no firma transacciones.

Ejemplo:

```bash
curl http://localhost:3001/api/agent/groups/7
```

Respuesta (campos principales):

```json
{
  "source": "on-chain",
  "read": {
    "commitment": "confirmed",
    "slot": 123,
    "signature": null,
    "lastGroupTransactionSignature": "..."
  },
  "programId": "XuxrrQPG9KrwEkqux3KoR3saeQKEqHo5e9UkAron1Vw",
  "group": { "address": "...", "status": "Active", "currentRound": 1 },
  "round": { "beneficiary": "...", "contributionsCount": 0 },
  "members": [],
  "contributions": { "pendingWallets": [], "prefunded": [] }
}
```

`read.signature` es `null` porque una lectura de estado no es una transacción. Si existe,
`lastGroupTransactionSignature` es la última firma real que tocó la cuenta `Group`; nunca se inventa
una firma de lectura. Si el grupo no existe responde `404 GROUP_NOT_FOUND`; si `groupId` no es un
entero positivo seguro responde `400 VALIDATION_ERROR`.

La respuesta no contiene claves privadas ni credenciales. Para cambiar el RPC o el programId se usan
las variables de entorno `RPC` y `PROGRAM_ID` del backend.

## Pruebas

```bash
pnpm --filter @pasanaku/api typecheck
pnpm --filter @pasanaku/api test
```

Los smoke tests (`src/smoke/apiSmoke.test.ts`) levantan la app en un puerto efímero y verifican
`GET /api/health`, `GET /api/groups/:id/history`, `GET /api/invitations?wallet=` y
`PUT /api/users/:wallet`. Comprueban códigos de respuesta y que ni las respuestas ni los logs de
`requestLogger`/`errorHandler` contienen credenciales del servidor. Con Supabase omitido, las rutas
auxiliares responden `503 SUPABASE_NOT_CONFIGURED`; los parámetros inválidos responden `400`.

`src/smoke/memoryStore.test.ts` cubre el modo `PASANAKU_DB=memory` descrito abajo.

## Almacén auxiliar en memoria (solo desarrollo local)

Sin un proyecto de Supabase disponible, la API puede guardar perfiles, invitaciones, índice de
grupos e índice de eventos en memoria:

```bash
PASANAKU_DB=memory pnpm --filter @pasanaku/api dev
```

```powershell
$env:PASANAKU_DB = "memory"; node --import tsx src/index.ts   # desde apps/api
```

- `PASANAKU_DB` acepta `supabase` (valor por defecto) o `memory`.
- Los datos viven en el proceso y se pierden al reiniciar la API. No se comparten entre máquinas.
- Mantiene los mismos contratos HTTP que Supabase (por ejemplo, perfil inexistente → `404`), pero no
  ejerce las políticas RLS de `supabase/migrations/0001_auxiliary_schema.sql`.
- La API se niega a arrancar con `PASANAKU_DB=memory` y `NODE_ENV=production`.
- Ningún dato auxiliar es estado financiero: la blockchain sigue siendo la única fuente de verdad.
