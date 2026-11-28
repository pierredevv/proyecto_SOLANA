-- PASANAKU auxiliary schema.
-- The blockchain is the ONLY financial source of truth. Tables below store profiles,
-- invitations and an index of on-chain events; they never authorize or custody funds.

create extension if not exists pgcrypto;

-- ── Profiles ───────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  wallet text primary key,
  display_name text,
  bio text,
  locale text not null default 'es' check (locale in ('es', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read" on public.profiles
  for select using (true);

-- ── Auxiliary group metadata (never financial state) ──────────────────────
create table if not exists public.group_metadata (
  group_pda text primary key,
  group_id bigint not null,
  creator_wallet text not null,
  name text,
  description text,
  frequency smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.group_metadata enable row level security;

drop policy if exists "group_metadata_public_read" on public.group_metadata;
create policy "group_metadata_public_read" on public.group_metadata
  for select using (true);

-- ── Invitations ────────────────────────────────────────────────────────────
create table if not exists public.invitations (
  code text primary key,
  group_pda text not null,
  created_by text not null,
  expires_at timestamptz,
  max_uses integer not null default 1 check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  created_at timestamptz not null default now()
);

alter table public.invitations enable row level security;

drop policy if exists "invitations_public_read_active" on public.invitations;
create policy "invitations_public_read_active" on public.invitations
  for select using (
    (expires_at is null or expires_at > now()) and uses < max_uses
  );

-- ── Event index (derived from Solana program logs) ────────────────────────
create table if not exists public.event_index (
  signature text primary key,
  group_pda text,
  event_name text not null,
  slot bigint not null,
  block_time bigint,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.event_index enable row level security;

drop policy if exists "event_index_public_read" on public.event_index;
create policy "event_index_public_read" on public.event_index
  for select using (true);

create index if not exists event_index_group_slot_idx
  on public.event_index (group_pda, slot desc);
create index if not exists event_index_event_name_idx
  on public.event_index (event_name);

-- Service role bypasses RLS. No anon/authenticated write policies exist:
-- only the backend using SUPABASE_SERVICE_ROLE_KEY may mutate these tables.
