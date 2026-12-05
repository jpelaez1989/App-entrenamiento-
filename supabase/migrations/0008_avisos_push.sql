-- Avisos al móvil (Web Push): suscripciones de cada dispositivo, avisos ya enviados y configuración privada.
create table if not exists public.push_suscripciones (
  endpoint text primary key,
  usuario uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  dispositivo text,
  creado timestamptz not null default now()
);
alter table public.push_suscripciones enable row level security;
drop policy if exists solo_mis_datos on public.push_suscripciones;
create policy solo_mis_datos on public.push_suscripciones for all using (auth.uid() = usuario) with check (auth.uid() = usuario);

create table if not exists public.avisos_enviados (
  usuario uuid not null references auth.users(id) on delete cascade,
  fecha date not null,
  tipo text not null,
  enviado timestamptz not null default now(),
  primary key (usuario, fecha, tipo)
);
alter table public.avisos_enviados enable row level security;
drop policy if exists solo_mis_datos on public.avisos_enviados;
create policy solo_mis_datos on public.avisos_enviados for select using (auth.uid() = usuario);

-- Solo la usa el servidor (sin políticas: nadie la lee desde la app).
create table if not exists public.config_privada (
  clave text primary key,
  valor text not null
);
alter table public.config_privada enable row level security;
insert into public.config_privada (clave, valor)
values ('token_cron', encode(gen_random_bytes(24), 'hex'))
on conflict (clave) do nothing;

-- Cada 10 minutos por la mañana (hora de Madrid la comprueba la función) se miran las noches nuevas.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('avisos-manana') where exists (select 1 from cron.job where jobname = 'avisos-manana');
select cron.schedule('avisos-manana', '*/10 3-11 * * *', $$
  select net.http_post(
    url := 'https://ozzwqkmsaieroqypjzql.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aviso-token', (select valor from public.config_privada where clave = 'token_cron')),
    body := '{}'::jsonb
  );
$$);
