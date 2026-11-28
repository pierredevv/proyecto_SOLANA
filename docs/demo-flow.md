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
