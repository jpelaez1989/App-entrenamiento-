-- Respuestas al entrenador: valoración después de cada entreno y síntomas del ciclo en la pregunta de la mañana.

alter table public.sensaciones
  add column sintomas_ciclo smallint check (sintomas_ciclo between 0 and 5);

create table public.valoraciones (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  fecha date not null,
  actividad uuid references public.actividades (id) on delete set null,
  rpe smallint check (rpe between 1 and 10),        -- esfuerzo percibido
  sensaciones text,
  molestia text,
  nota text,
  creado timestamptz not null default now()
);
create index on public.valoraciones (usuario, fecha desc);
alter table public.valoraciones enable row level security;
create policy "solo_mis_datos" on public.valoraciones for all using (usuario = auth.uid()) with check (usuario = auth.uid());
