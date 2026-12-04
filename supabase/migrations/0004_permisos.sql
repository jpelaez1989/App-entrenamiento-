-- Los proyectos nuevos de Supabase ya no dan permisos automáticos sobre las tablas.
-- RLS sigue limitando cada fila a su dueño; esto solo abre la puerta a los roles de la app.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
