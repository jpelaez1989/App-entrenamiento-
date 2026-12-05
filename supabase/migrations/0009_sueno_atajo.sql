-- Sueño al instante desde el iPhone (Atajos de Apple): enlace personal y noches recibidas con sus fases.
create table if not exists public.atajo_tokens (
  token text primary key,
  usuario uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);
alter table public.atajo_tokens enable row level security;
create policy solo_mis_datos on public.atajo_tokens for all using (auth.uid() = usuario) with check (auth.uid() = usuario);

create table if not exists public.sueno_atajo (
  usuario uuid not null references auth.users(id) on delete cascade,
  fecha date not null,
  sueno_s integer,
  en_cama_s integer,
  profundo_s integer,
  rem_s integer,
  ligero_s integer,
  despierto_s integer,
  inicio timestamptz,
  fin timestamptz,
  datos jsonb,
  recibido timestamptz not null default now(),
  primary key (usuario, fecha)
);
alter table public.sueno_atajo enable row level security;
create policy solo_mis_datos on public.sueno_atajo for select using (auth.uid() = usuario);
