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
