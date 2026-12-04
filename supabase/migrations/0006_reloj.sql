-- Umbrales del atleta configurados en intervals.icu (FTP, pulso umbral y máximo, ritmo umbral).
alter table public.perfiles add column if not exists reloj jsonb;
