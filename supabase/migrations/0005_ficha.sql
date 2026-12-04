-- La ficha del atleta (lo que cuenta en la entrevista del entrenador y en Perfil),
-- guardada en la nube para no perderla y verla igual en el móvil y en el ordenador.
alter table public.perfiles add column if not exists ficha jsonb;
