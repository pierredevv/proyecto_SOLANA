# Auditoría i18n (PAS-05)

Estado: **verificada localmente**. No implica deploy ni capturas de navegador.

## Alcance

- Diccionarios: `apps/web/src/i18n/es.ts` (fuente de verdad) y `apps/web/src/i18n/en.ts`.
- Resolución de idioma: `apps/web/src/i18n/index.ts` y `apps/web/src/contexts/I18nContext.tsx`.
- Consumidores: `apps/web/src/**/*.tsx` y `apps/web/src/utils/errors.ts`.
- Estados on-chain: `GROUP_STATUS` en `packages/shared/src/constants.ts`.

## Esquema de flujo de idioma

```mermaid
flowchart TD
  A[Arranque de la app] --> B[I18nProvider]
  B --> C{localStorage pasanaku.locale}
  C -- es/en válido --> D[localeGuardado]
  C -- ausente o inválido --> E[DEFAULT_LOCALE = es]
  D --> F[document.documentElement.lang = locale]
  E --> F
  F --> G[t(key, vars) → translate(locale, key, vars)]
  G --> H{diccionario[locale] tiene la clave?}
  H -- sí --> I[texto traducido + interpolación {var}]
  H -- no --> J[devuelve la clave cruta — fallback de diagnóstico]
  I --> K[UI en español o inglés]
  J --> L[bug visible: status.Created, etc.]
```

El usuario puede cambiar entre `es` y `en` desde `Header` o `Profile`; la elección se persiste en
localStorage. No hay detección automática del idioma del navegador: el español siempre gana si no
hay una preferencia guardada válida.

## Hallazgos y correcciones

| Hallazgo | Evidencia | Corrección |
|---|---|---|
| Faltaban las 7 etiquetas `status.*` | `StatusBadge.tsx` y `ExploreGroups.tsx` llaman `t(\`status.${name}\`)`; ningún diccionario tenía el grupo `status`. La UI mostraba claves literales como `status.PayoutReady`. | Añadidas `status.Created`, `Filling`, `Ready`, `Active`, `PayoutReady`, `Completed` y `Cancelled` en es/en. |
| Texto fijo en inglés en la ruta 404 | `App.tsx`: `description="Page not found"`. | `common.pageNotFound` en es/en + `t()`. |
| `aria-label` fijos en inglés | `Header.tsx`: `"Main navigation"` y `"Mobile navigation"`. | `nav.mainNavigation` y `nav.mobileNavigation` en es/en + `t()`. |
| `t()` aceptaba cualquier `string` | `I18nContext` tipaba `t: (key: string) => string`, por lo que las claves dinámicas escapaban del chequeo de tipos. | `t: (key: TranslationKey) => string`; el typecheck ahora valida también `status.${GroupStatusName}`. |

Paridad antes y después: **304 claves en `es` / 304 en `en`**, sin claves faltantes ni sobrantes.
Tras las correcciones de PAS-05: **314 claves por idioma** (7 estados, `common.pageNotFound` y dos
`aria-label` nuevos), con paridad exacta verificada por el test de auditoría. Tras PAS-06 hay
**316 claves por idioma** (se añadieron el banner del token y la pista de red), también con paridad
exacta.

## Verificación ejecutada

```bash
pnpm --filter @pasanaku/web typecheck
pnpm --filter @pasanaku/web test
```

- `typecheck`: verde. Confirma que todos los `t()` —incluidos los dinámicos— usan claves existentes.
- `test`: **6 passed, 0 failed**. `tests/i18nAudit.test.ts` comprueba paridad es/en, que toda clave
  resuelve a texto no vacío en ambos idiomas, que los 7 estados de `GROUP_STATUS` tienen etiqueta,
  que `es` es el default y único fallback, la interpolación de variables y que los tres textos
  corregidos no vuelven a quedar hardcodeados.

**Limitación:** no se capturaron pantallas del navegador. El DoD de capturas/esquema de flujo se
cubre con el esquema Mermaid de arriba y la auditoría automatizada; para evidencia visual se requiere
un entorno con navegador y wallet, que hoy depende del deploy Devnet pendiente.
