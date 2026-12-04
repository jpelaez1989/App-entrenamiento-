-- Cada atleta guarda su propia clave de intervals.icu. RLS ya limita cada fila de perfiles a su dueño.
alter table public.perfiles add column if not exists intervals_clave text;
