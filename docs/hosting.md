# Hosting (web on Vercel, API on Render)

The Anchor program already runs on Devnet (`docs/deployment.md`). This guide publishes the two
apps. Deploy the API first, because the web build needs its public URL.

| Service | Platform | Config in repo |
|---|---|---|
| `apps/api` | Render (Blueprint) | `render.yaml` |
| `apps/web` | Vercel | `vercel.json` |

Both platforms build from GitHub, so the branch must be pushed before deploying.

## 1. API on Render

1. Render dashboard → **New → Blueprint** → connect the GitHub repository and pick the branch.
2. Render reads `render.yaml` and creates `pasanaku-api` (free plan). Fill the prompted values:
   - `CORS_ORIGIN`: the Vercel URL from step 2 (for example `https://pasanaku.vercel.app`). If
     the web is not deployed yet, enter a placeholder and update it after step 2.
   - Supabase, Groq and Firecrawl keys are optional. Leave them empty to keep those routes at
     `503`. `PASANAKU_DB=memory` is rejected in production, so profiles and invitations need a real
     Supabase project.
3. After the deploy, check `https://<render-service>.onrender.com/api/health` → `{"ok":true}` and
   `https://<render-service>.onrender.com/api/agent/groups/137130787` → on-chain group state.

Notes:

- The free plan sleeps when idle; the first request after a pause takes about 30 seconds.
- The start command uses `tsx` (`node --import tsx src/index.ts`) because `packages/shared` emits
  extensionless ESM imports that `node dist/index.js` cannot resolve. That is why the build installs
  devDependencies (`--prod=false`).

## 2. Web on Vercel

1. Vercel dashboard → **Add New → Project** → import the repository. Keep **Root Directory** as the
   repository root; `vercel.json` defines install, build and output (`apps/web/dist`).
2. Add these environment variables (Production and Preview) before the first build. `VITE_*`
   values are embedded at build time, so changing them requires a redeploy.

   | Variable | Value |
   |---|---|
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` (makes Vercel use `pnpm@12.18.0` from `packageManager`) |
   | `VITE_SOLANA_NETWORK` | `devnet` |
   | `VITE_SOLANA_RPC_URL` | `https://api.devnet.solana.com` |
   | `VITE_SOLANA_PROGRAM_ID` | `XuxrrQPG9KrwEkqux3KoR3saeQKEqHo5e9UkAron1Vw` |
   | `VITE_PASANAKU_TEST_MINT` | `4oLiZGnyYZ5UF4QyVYCcD3SkqYMPePhTErqA1bg6VmxL` |
   | `VITE_API_URL` | `https://<render-service>.onrender.com/api` |

3. Deploy, then set the resulting URL as `CORS_ORIGIN` on Render (redeploy the API).

The app uses a hash router, so no rewrite rules are needed.

## 3. Smoke check

- Open the Vercel URL: the test-token banner is visible and there is no `Buffer is not defined`.
- Connect a Devnet wallet and create a group; sign the transaction and confirm it in Explorer with
  `?cluster=devnet`.

Never put `SUPABASE_SERVICE_ROLE_KEY`, Groq or Firecrawl keys in Vercel: they are server-only and
belong to Render. The test mint is labeled **USDC Test (PASANAKU)** and is not official USDC.
