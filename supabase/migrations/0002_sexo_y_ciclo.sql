-- Sexo del atleta y datos que cambian cómo se plantea su entrenamiento.

alter table public.perfiles
  add column sexo text check (sexo in ('mujer','hombre')),
  add column altura_cm int,
  add column anos_entrenando numeric(4,1),
  -- Solo si la atleta quiere compartirlo (todo opcional):
  add column registra_ciclo boolean not null default false,
  add column anticonceptivo_hormonal boolean,
  add column etapa_vital text check (etapa_vital in ('general','embarazo','posparto','perimenopausia','menopausia'));

-- Registro del ciclo menstrual (opcional) para ajustar cargas, recuperación y nutrición por fase.
create table public.ciclo (
  usuario uuid not null references auth.users (id) on delete cascade,
  fecha date not null,
  dia_ciclo smallint,
  fase text check (fase in ('menstrual','folicular','ovulacion','lutea')),
  sintomas text[] not null default '{}',     -- 'dolor','cansancio','hinchazon','sueno_malo'...
  intensidad_sintomas smallint check (intensidad_sintomas between 0 and 5),
  primary key (usuario, fecha)
);
alter table public.ciclo enable row level security;
create policy "solo_mis_datos" on public.ciclo for all using (usuario = auth.uid()) with check (usuario = auth.uid());
