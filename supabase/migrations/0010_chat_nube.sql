-- Chat con Noa guardado en la nube (no se pierde y es el mismo en Safari y en el icono).
alter table public.perfiles add column if not exists chat jsonb, add column if not exists chat_previo jsonb, add column if not exists chat_actualizado bigint;
