-- Conexiones de cada usuario con las marcas de relojes (Polar primero; luego Garmin, COROS, Suunto...).
-- La app ve qué tiene conectado; los tokens viven aparte y solo los leen las funciones del servidor.

create table if not exists public.conexiones (
  usuario uuid not null references auth.users (id) on delete cascade,
  proveedor text not null check (proveedor in ('polar','garmin','coros','suunto','intervals')),
  id_externo text,                                  -- id del usuario en la marca (Polar: x_user_id)
  estado text not null default 'activa' check (estado in ('activa','revocada','error')),
  ultimo_error text,
  ultima_sincronizacion timestamptz,
  creado timestamptz not null default now(),
  primary key (usuario, proveedor)
);
alter table public.conexiones enable row level security;
create policy solo_mis_datos on public.conexiones for select using (auth.uid() = usuario);
create index if not exists conexiones_externo on public.conexiones (proveedor, id_externo);

-- Tokens: sin políticas, así que solo el rol de servicio (las funciones) los ve.
create table if not exists public.conexiones_tokens (
  usuario uuid not null references auth.users (id) on delete cascade,
  proveedor text not null,
  access_token text not null,
  refresh_token text,
  caduca timestamptz,
  actualizado timestamptz not null default now(),
  primary key (usuario, proveedor)
);
alter table public.conexiones_tokens enable row level security;
revoke all on public.conexiones_tokens from anon, authenticated;

-- Estados de OAuth de un solo uso (evitan que alguien cuele su cuenta en la tuya).
create table if not exists public.oauth_estados (
  estado text primary key,
  usuario uuid not null references auth.users (id) on delete cascade,
  proveedor text not null,
  volver_a text,
  creado timestamptz not null default now()
);
alter table public.oauth_estados enable row level security;
revoke all on public.oauth_estados from anon, authenticated;

-- Fases del sueño y origen del dato en la recuperación diaria.
alter table public.bienestar add column if not exists origen text;
alter table public.bienestar add column if not exists sueno_inicio timestamptz;
alter table public.bienestar add column if not exists sueno_fin timestamptz;
alter table public.bienestar add column if not exists profundo_s int;
alter table public.bienestar add column if not exists rem_s int;
alter table public.bienestar add column if not exists ligero_s int;
