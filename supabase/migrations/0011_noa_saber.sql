-- Saber compartido de Noa: lo que aprende de las fuentes científicas y, sin datos personales,
-- de la experiencia con todos los atletas. Lo leen y lo amplían todos los usuarios con sesión.
create table if not exists public.noa_saber (
  id bigserial primary key,
  creado timestamptz not null default now(),
  disciplina text not null,
  tipo text not null check (tipo in ('guia', 'experiencia', 'revision')),
  texto text not null check (char_length(texto) <= 600),
  nivel text,
  fuente text,
  autor uuid not null default auth.uid() references auth.users(id) on delete cascade
);
create index if not exists noa_saber_disc on public.noa_saber (disciplina, creado desc);
alter table public.noa_saber enable row level security;
create policy "leer saber" on public.noa_saber for select to authenticated using (true);
create policy "añadir saber" on public.noa_saber for insert to authenticated with check (autor = auth.uid());
