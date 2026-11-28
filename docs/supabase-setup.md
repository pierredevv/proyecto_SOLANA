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
SUPABASE_SERVICE_ROLE_KEY=
```

- `SUPABASE_ANON_KEY` acepta la publishable key (`sb_publishable_…`) para lecturas públicas.
- `SUPABASE_SERVICE_ROLE_KEY` **no fue entregada** y queda vacía. Sin ella, las rutas que escriben responden `503 SUPABASE_NOT_CONFIGURED`.
- La publishable key es pública; la service role key **nunca** debe escribirse en el frontend, logs, PRs ni capturas.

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
| Lecturas con publishable key | `profiles`, `group_metadata`, `invitations` y `event_index` → HTTP/SDK sin error, 0 filas |
| Escritura anónima negativa | `insert` en `profiles` rechazado con `42501 new row violates row-level security policy` |
| Persistencia de la prueba negativa | `count = 0` para `RLS_NEGATIVE_TEST_DO_NOT_PERSIST` |

## Lo que falta para dar `PAS-03` por terminado

1. Entregar la **service role key** del proyecto `kmolrjyufivitnbrwqyz` para guardarla solo en `.env` local (`SUPABASE_SERVICE_ROLE_KEY`).
2. Repetir los smoke tests de la API contra Supabase real:
   - `PUT /api/users/:wallet` (upsert de perfil).
   - `GET /api/invitations?wallet=…` y creación de invitación.
   - `GET /api/groups/:id/history` con evento indexado.
3. Confirmar que las respuestas y logs no contienen credenciales.
4. Decidir si se mitigan los 2 WARN de `rls_auto_enable()`; no se tocó porque son parte del comportamiento por defecto de Supabase y no fueron introducidos por este cambio.

## Nota de propiedad

`supabase/**` y la documentación nueva de API/DB pertenecen a `@zzzRaxx`. Este cambio se abre como PR para su revisión; no modifica la tabla de propiedad permanente.
