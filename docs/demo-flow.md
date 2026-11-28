# Demo flow — Pasanaku UAGRM

Duración objetivo: menos de 3 minutos. Token: mint de prueba de 6 decimales, etiquetado
**USDC Test (PASANAKU)**. No presentarlo como USDC oficial ni como dinero real.

## Configuración

| Parámetro | Valor |
|---|---|
| Nombre | Pasanaku UAGRM |
| Participantes | 3 (Ana, Carlos, María) |
| Aporte por ronda | 10 tokens de prueba |
| Fondo por ronda | 30 tokens |
| Rondas | 3 |
| Total aportado por persona | 30 tokens |
| Total movilizado | 90 tokens |
| Orden | Ana → Carlos → María (orden de incorporación) |

## Pasos

1. Conectar wallet en la web.
2. Crear el grupo desde **Create Group**: nombre, 3 participantes, aporte 10, mint de prueba,
   frecuencia mensual. Se explica que el orden es el de incorporación y se congela al iniciar.
3. Unirse con las tres wallets de prueba, en orden Ana → Carlos → María. La UI muestra sus posiciones.
4. `start_group`: se crea la ronda 1 con Ana como beneficiaria.
5. Cada wallet deposita 10 mediante `deposit(1)`. El progreso pasa a 3/3 y el estado a PAYOUT_READY.
6. `release_payout(1)`: la bóveda envía 30 a Ana. Verificar balance y firma en Solana Explorer.
7. Repetir rondas 2 (Carlos) y 3 (María).
8. El grupo queda COMPLETED; el historial muestra las firmas verificables.

## Flujo asistido por AI (PASANAKU AI + Firecrawl)

Requiere `GROQ_API_KEY` y `FIRECRAWL_API_KEY` configuradas **solo en el backend**. Sin ellas los
endpoints responden `503` y la interfaz muestra un error claro; no se simula extracción.

1. Abrir **Asistente IA** desde la navegación.
2. Escribir: *«Crea un grupo de 5 personas, 20 tokens mensuales, quiero la posición 3»*.
   El backend con Groq devuelve una propuesta; la UI muestra aporte, pozo por ronda, rondas y posición.
3. Corregir cualquier campo en el formulario editable. La salida del modelo es una propuesta,
   nunca estado financiero autoritativo.
4. Pulsar **Preparar transacción sin firmar**. El backend valida las reglas y devuelve una
   transacción `initialize_group` sin firmar; la UI muestra los efectos antes de cualquier firma.
5. Confirmar explícitamente en el diálogo. Recién entonces la wallet pide la firma.
6. Variante Firecrawl: pegar la URL de un acuerdo público. El backend extrae el contenido,
   lo trata como dato no confiable y propone un JSON; la misma revisión humana aplica.

Reglas visibles en la UI: token de prueba, no USDC oficial; sin firma automática; sin claves en
el frontend; sin afirmación de verificación legal del documento externo.

## Mensaje de pitch (resumen)

> Jesús, familia y comunidad ahorran juntos cada mes y por turnos reciben el fondo acumulado. Eso es
> Pasanaku en Bolivia. Hoy depende de la confianza y la contabilidad manual. Con Solana y Anchor,
> PASANAKU vuelve esas reglas programables: depósitos verificados, fondos en una bóveda PDA y pagos
> automáticos al beneficiario correcto. Empezamos en Bolivia, pero la misma infraestructura sirve
> para tandas, juntas y ROSCAs en toda Latinoamérica. PASANAKU: Save together. Trust the protocol.

## No afirmar

- Que se usa USDC real.
- Que la blockchain garantiza aportes futuros.
- Que el contrato está auditado o que los fondos son “seguros” en términos absolutos.

## Checklist manual de ejecución (PAS-07)

**Estado: PENDIENTE de ejecución en navegador.** No hay firmas ni capturas registradas en esta
sección. El checklist se puede ensayar contra un validador local, pero las firmas de ensayo **no**
sustituyen a las de Devnet y deben etiquetarse como locales.

### Precondiciones

| Precondición | Estado verificado |
|---|---|
| Contrato compilado y 18 tests Anchor locales en verde | SÍ (`pnpm test:contract`) |
| Programa desplegado en Devnet | NO — `PAS-01` bloqueado por fondeo del deployer |
| Mint de prueba de 6 decimales creado | NO — `PASANAKU_TEST_MINT` vacío |
| Tres wallets de prueba con SOL y tokens de prueba | NO |
| Validador local disponible para ensayo | SÍ (usado en `PAS-12`, sin navegador) |
| Banner “token de prueba, no USDC oficial” visible en todas las rutas | SÍ (PAS-06, verificado por test) |

No iniciar el checklist en Devnet hasta que `PAS-01` esté completo y `docs/deployment.md` registre el
`solana program show` y el mint reales.

### Pasos y evidencia a capturar

Marca cada casilla solo cuando el paso haya terminado **y** la firma esté pegada en la tabla.

- [ ] **0. Arranque.** `pnpm install --frozen-lockfile && pnpm dev`. Abrir la web, confirmar el
  banner de token de prueba y la red mostrada en el menú de wallet. Cambiar es/en y verificar que no
  aparezcan claves literales como `status.PayoutReady`.
- [ ] **1. Conectar wallet.** Phantom o Solflare en la red configurada. Si se rechaza la conexión,
  mostrarse el mensaje localizado; no se muestra el error crudo del adapter.
- [ ] **2. Crear grupo.** Navegación → *Crear grupo* / *Create group*: nombre `Pasanaku UAGRM`,
  3 participantes, aporte `10`, frecuencia mensual. Confirmar el aviso de orden de incorporación.
  Firma: `initialize_group`.
- [ ] **3. Verificar creación.** Detalle del grupo: estado `Creado`/`Created`, 0/3 miembros,
  bóveda 0. La cuenta existe on-chain; no depender del índice auxiliar.
- [ ] **4. Incorporaciones.** Unirse con Ana → Carlos → María, en ese orden. Posiciones 1, 2 y 3.
  Tres firmas `join_group`.
- [ ] **5. Prefund (opcional).** Ana adelanta 10 y aparece *Adelantó su aporte*. Probar el reembolso
  solo en un grupo cancelado de ensayo; no en el grupo de la demo.
- [ ] **6. Iniciar ciclo.** `start_group`: se congelan Ana → Carlos → María, se crea la ronda 1 y el
  beneficiario es Ana. Verificar que la bóveda sigue con el fondo correcto.
- [ ] **7. Depósitos ronda 1.** Cada wallet deposita 10. Progreso 3/3, estado *Pago listo* /
  *Payout ready*, bóveda 30. Tres firmas `deposit`.
- [ ] **8. Liberar pago.** `release_payout(1)`: 30 a Ana, se abre la ronda 2 con Carlos. Verificar
  balance del beneficiario y firma en Explorer. Repetir rondas 2 y 3 (Carlos y María).
- [ ] **9. Cierre.** Estado `Finalizado`/`Completed`; el historial muestra todas las firmas con
  enlace a Explorer.
- [ ] **10. Doble comprobación (opcional).** `GET /api/agent/groups/:groupId` debe devolver el mismo
  estado leído en la UI, sin Supabase y sin firma propia.

### Registro de firmas

Completar con la firma real copiada de la UI o de Explorer. **No pegar firmas de ensayo local aquí.**

| Paso | Operación | Firma (Explorer del cluster correcto) | Estado |
|---|---|---|---|
| 2 | `initialize_group` | PENDIENTE | No ejecutado |
| 4a | `join_group` (Ana) | PENDIENTE | No ejecutado |
| 4b | `join_group` (Carlos) | PENDIENTE | No ejecutado |
| 4c | `join_group` (María) | PENDIENTE | No ejecutado |
| 6 | `start_group` | PENDIENTE | No ejecutado |
| 7a | `deposit` ronda 1 (Ana) | PENDIENTE | No ejecutado |
| 7b | `deposit` ronda 1 (Carlos) | PENDIENTE | No ejecutado |
| 7c | `deposit` ronda 1 (María) | PENDIENTE | No ejecutado |
| 8a | `release_payout` ronda 1 | PENDIENTE | No ejecutado |
| 8b | `release_payout` ronda 2 | PENDIENTE | No ejecutado |
| 8c | `release_payout` ronda 3 | PENDIENTE | No ejecutado |

### Registro de capturas

| ID | Pantalla esperada | Archivo | Estado |
|---|---|---|---|
| S1 | Banner de token + wallet conectada | — | No capturada |
| S2 | Formulario de creación con aviso de orden | — | No capturada |
| S3 | Detalle del grupo recién creado | — | No capturada |
| S4 | Tabla de miembros con posiciones | — | No capturada |
| S5 | Ronda 1 en 3/3 y estado *Pago listo* | — | No capturada |
| S6 | Diálogo de firma antes de enviar | — | No capturada |
| S7 | Éxito con firma y enlace a Explorer | — | No capturada |
| S8 | Historial con todas las firmas | — | No capturada |

### Definition of done

El checklist solo se marca como ejecutado cuando: (a) las 11 firmas de la tabla son reales y
verificables en el Explorer del cluster usado; (b) las 8 capturas existen; (c) se registró el grupo y
el mint usados; y (d) no se ha afirmado USDC oficial, verificación legal ni deploy no ejecutado.
Hasta entonces, el estado oficial es **checklist preparado, ejecución pendiente**.
