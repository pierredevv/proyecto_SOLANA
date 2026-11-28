# Errores de wallet y banner de token de prueba (PAS-06)

Estado: **verificado localmente con tests**. No se conectó una wallet real ni se capturaron pantallas.

## Errores del Wallet Adapter

Wallet Adapter `0.15.40` no expone `error` en `useWallet()`. Los adapters emiten el evento `error`,
así que `apps/web/src/hooks/useWalletError.ts` se suscribe al adapter seleccionado y guarda **solo**
una clave de traducción; el mensaje crudo nunca se renderiza (puede contener URLs o detalles del
proveedor). Al cambiar de wallet se limpia el estado y se cancela la suscripción.

| Entrada detectada | Clave | Texto es |
|---|---|---|
| `WalletSignTransactionError`, código `4001` o “user rejected” | `tx.rejected` | Rechazaste la firma. No se envió ninguna transacción. |
| “No compatible wallet”, “wallet not installed” o sin adapters | `wallet.notDetected` | No se detectó una wallet compatible |
| “Wrong network”, “network mismatch”, “chain id” | `wallet.wrongNetwork` | Revisa la red seleccionada en tu wallet |
| “Insufficient SOL/lamports/funds for fee” | `wallet.insufficientSol` | Saldo de SOL insuficiente para pagar la comisión de la transacción. |
| “Insufficient token/SPL balance” | `wallet.insufficientTokens` | Saldo insuficiente del token de prueba para este aporte. |
| Cualquier otro error | `tx.unknownError` | Ocurrió un error inesperado. Inténtalo de nuevo. |

`classifyError()` (usado al firmar/enviar) y `classifyWalletError()` (usado al conectar) comparten
`isWalletRejection()` e `isInsufficientFunds()`. Se añadió el caso de token insuficiente antes del
genérico de SOL para no mostrar un mensaje engañoso.

El menú de la wallet muestra además `wallet.networkHint` con la red configurada en la app
(`config.network`) y la instrucción de cambiar de red antes de firmar. No se inventa una detección de
red que el adapter no provee.

## Banner de token de prueba

`App.tsx` muestra un aviso persistente (`role="note"`) debajo del header, en todas las rutas:

- es: “Token de prueba PASANAKU: no es USDC oficial, no tiene valor monetario ni representa fondos reales.”
- en: “PASANAKU test token: not official USDC, no monetary value and no representation of real funds.”

Es un aviso sobrio, sin iconos de dinero, logos de USDC ni palabras que sugieran valor, inversión o
respaldo. El mismo mensaje ya aparecía en el landing y en el asistente; el banner cubre el resto de
páginas y no se puede ocultar.

## Verificación ejecutada

```bash
pnpm --filter @pasanaku/web typecheck
pnpm --filter @pasanaku/web test
```

- `typecheck`: verde.
- `test`: **10 passed, 0 failed** (6 de i18n + 4 de wallet/banner). Cubre el mapeo de errores, la
  existencia de las claves en es/en, la ausencia de URLs en los textos y la presencia del banner.

**Limitación:** no se ejecutó un flujo real de conexión/rechazo con una wallet instalada; la
verificación es de clasificación y renderizado de las claves, no de comportamiento del proveedor.
