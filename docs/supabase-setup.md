# Supabase dedicado de PASANAKU

Estado verificado el **2026-11-28**. Supabase es **auxiliar**: la blockchain sigue siendo la única fuente de verdad financiera. Ninguna tabla custodia fondos ni autoriza movimientos.

## Proyecto

- Proyecto: `hackathon_solana` (`kmolrjyufivitnbrwqyz`), entorno `production`.
- URL pública: `https://kmolrjyufivitnbrwqyz.supabase.co`.
- **No se usó** el proyecto `aofqmxnvcbijynfdzhvf` al que está conectado el MCP; ese MCP se ignoró deliberadamente para evitar escribir en el proyecto equivocado.

## Configuración local

El monorepo usa un único `.env` en la raíz. Las variables `NEXT_PUBLIC_SUPABASE_*` entregadas se mapean a los nombres que consume el backend:

```dotenv
SUPABASE_URL=https://kmolrjyufivitnbrwqyz.supabase.co
SUPABASE_ANON_KEY=<publishable key entregada>
SUPABASE_SERVICE_ROLE_KEY=<service role key entregada; solo .env local>
```

- `SUPABASE_ANON_KEY` acepta la publishable key (`sb_publishable_…`) para lecturas públicas.
- La service role key fue entregada y verificada por su payload JWT: `ref = kmolrjyufivitnbrwqyz`, `role = service_role`, expira `2036-11-28`. Está **solo** en `.env` local, que está en `.gitignore`.
- Ninguna credencial se escribió en archivos versionados, respuestas HTTP ni logs.

## Migración aplicada

Se aplicó `supabase/migrations/0001_auxiliary_schema.sql` al proyecto dedicado con:

```bash
SUPABASE_DB_PASSWORD=<password local> \
  supabase db push --remote=kmolrjyufivitnbrwqyz --yes
```

Dry-run previo: `Would push these migrations: • 0001_auxiliary_schema.sql`.
Resultado: `Applying migration 0001_auxiliary_schema.sql...` y `Finished supabase db push`.
Historial remoto consultado después: `version = 0001`.

## Verificación ejecutada

| Comprobación | Resultado |
|---|---|
| Tablas en `public` | `event_index`, `group_metadata`, `invitations`, `profiles` |
| RLS | Habilitado en las 4 tablas (`relrowsecurity = true`) |
| Policies | Solo `SELECT`: `profiles_public_read`, `group_metadata_public_read`, `invitations_public_read_active` (activas y con usos disponibles), `event_index_public_read` |
| `supabase db lint --remote=…` | `No schema errors found` |
| Advisors de performance | `No issues found` |
| Advisors de seguridad | 2 `WARN` por `public.rls_auto_enable()` (`SECURITY DEFINER`, ejecutable por `anon`/`authenticated`). Función de plataforma presente en el proyecto; **no la creó ni la modificó esta migración** |
| Lecturas con publishable key | `profiles`, `group_metadata`, `invitations` y `event_index` → SDK sin error, 0 filas |
| Escritura anónima negativa | `insert` en `profiles` rechazado con `42501 new row violates row-level security policy` |
| Persistencia de la prueba negativa | `count = 0` para `RLS_NEGATIVE_TEST_DO_NOT_PERSIST` |
| Smoke de API con service role | `pnpm --filter @pasanaku/api test` → **17 passed, 0 failed**. Se ejecutaron las ramas configuradas: `GET /api/groups/777/history` (200/404), `GET /api/invitations?wallet=…` (200) y `PUT /api/users/:wallet` (200) |
| Fuga de secretos en smoke | Las aserciones `assertNoSecrets` pasaron en respuestas y logs |
| Limpieza posterior | El perfil creado por el smoke (`wallet = 6QyEiW1…`) se eliminó con service role; `count = 0` en las 4 tablas |

## Estado final de `PAS-03`

**DONE** con evidencia ejecutada:

1. Proyecto dedicado configurado; el MCP con otro proyecto no fue utilizado.
2. Migración aplicada y registrada en `schema_migrations`.
3. RLS verificado, lint sin errores y advisors revisados.
4. Credenciales configuradas solo en `.env` local.
5. Smoke tests de API ejecutados contra Supabase real, sin secretos en respuestas ni logs.
6. Datos de prueba eliminados; las tablas quedaron vacías.

Única observación no bloqueante: los 2 WARN de `rls_auto_enable()`, función de plataforma no introducida por este cambio. No se modificó porque alterar el comportamiento por defecto de Supabase queda fuera del alcance de `PAS-03`.

## Nota de propiedad

`supabase/**` y la documentación nueva de API/DB pertenecen a `@zzzRaxx`. Este cambio se abre como PR para su revisión; no modifica la tabla de propiedad permanente.

`PAS-01` (Devnet) sigue **BLOCKED** por falta de fondeo; Supabase no cambia ese estado.
