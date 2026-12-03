-- Esquema de la app de entrenamiento (versión personal).
-- Cada tabla está protegida para que cada usuario solo vea sus propios datos.

create extension if not exists pgcrypto;

-- Perfil del atleta
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text,
  fecha_nacimiento date,
  peso_kg numeric(5,2),
  deportes text[] not null default '{}',            -- 'running','trail','ciclismo','triatlon'
  fc_max int,
  fc_reposo_base int,
  umbral_ritmo_seg_km int,                          -- ritmo umbral de carrera (segundos por km)
  ftp_vatios int,                                   -- potencia umbral en bici
  css_seg_100m int,                                 -- ritmo crítico de natación
  horas_semana numeric(4,1),
  dias_disponibles text[] not null default '{}',    -- 'lun','mar',...
  lesiones text,
  zona_horaria text not null default 'Europe/Madrid',
  intervals_ultima_sincronizacion timestamptz,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

-- Objetivos y carreras
create table public.carreras (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  nombre text not null,
  fecha date not null,
  deporte text not null,                            -- 'running','trail','ciclismo','triatlon'
  distancia_km numeric(7,2),
  desnivel_m int,
  prioridad char(1) not null default 'A' check (prioridad in ('A','B','C')),
  objetivo text,
  track_gpx text,                                   -- recorrido de la carrera
  analisis jsonb,                                   -- perfil, tramos, ritmos por tramo
  creado timestamptz not null default now()
);

-- Entrenos realizados (llegan de intervals.icu: Suunto, Hammerhead...)
create table public.actividades (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  origen text not null default 'intervals',
  id_origen text not null,
  inicio timestamptz,
  fecha date not null,
  deporte text,
  nombre text,
  distancia_m numeric,
  tiempo_mov_s int,
  desnivel_m numeric,
  fc_media int,
  fc_max int,
  potencia_media int,
  potencia_normalizada int,
  carga numeric,                                    -- carga de entrenamiento (tipo TSS)
  intensidad numeric,
  datos jsonb,                                      -- respuesta completa, por si hace falta más tarde
  creado timestamptz not null default now(),
  unique (usuario, origen, id_origen)
);
create index on public.actividades (usuario, fecha desc);

-- Recuperación diaria: sueño, pulso en reposo, VFC (del reloj vía intervals.icu)
create table public.bienestar (
  usuario uuid not null references auth.users (id) on delete cascade,
  fecha date not null,
  sueno_s int,
  sueno_puntuacion int,
  sueno_calidad int,                                -- 1 malo ... 4 excelente
  fc_reposo int,
  vfc_rmssd numeric,
  peso_kg numeric(5,2),
  forma_ctl numeric,                                -- forma física (carga crónica)
  fatiga_atl numeric,                               -- fatiga (carga aguda)
  datos jsonb,
  actualizado timestamptz not null default now(),
  primary key (usuario, fecha)
);

-- Pregunta rápida de la mañana
create table public.sensaciones (
  usuario uuid not null references auth.users (id) on delete cascade,
  fecha date not null,
  energia smallint check (energia between 1 and 5),
  agujetas smallint check (agujetas between 1 and 5),
  estres smallint check (estres between 1 and 5),
  motivacion smallint check (motivacion between 1 and 5),
  molestia text,
  nota text,
  creado timestamptz not null default now(),
  primary key (usuario, fecha)
);

-- Entrenos planificados
create table public.sesiones_plan (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  fecha date not null,
  deporte text not null,
  tipo text not null,                               -- 'rodaje','series','tirada_larga','fondo_bici','subidas','descanso'...
  titulo text not null,
  descripcion text,
  duracion_min int,
  distancia_km numeric(6,2),
  desnivel_m int,
  zona_objetivo text,
  terreno text,                                     -- 'asfalto','sendero','carretera','gravel','btt'
  estado text not null default 'pendiente' check (estado in ('pendiente','hecho','ajustado','saltado')),
  ajuste_motivo text,
  actividad uuid references public.actividades (id) on delete set null,
  creado timestamptz not null default now()
);
create index on public.sesiones_plan (usuario, fecha);

-- Rutas generadas para un entreno
create table public.rutas (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  sesion uuid references public.sesiones_plan (id) on delete set null,
  nombre text,
  perfil text not null,                             -- perfil de GraphHopper usado
  salida jsonb not null,                            -- {lat, lon}
  llegada jsonb,
  distancia_m numeric,
  desnivel_pos_m numeric,
  desnivel_neg_m numeric,
  geometria jsonb,                                  -- puntos [lon, lat, alt]
  favorita boolean not null default false,
  creado timestamptz not null default now()
);

-- Material
create table public.material (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  tipo text not null,                               -- 'zapatillas','bici','casco','neopreno','mochila'...
  marca text,
  modelo text,
  uso text,                                         -- 'asfalto','trail','carretera'...
  km_actuales numeric not null default 0,
  km_maximo numeric,
  activo boolean not null default true,
  creado timestamptz not null default now()
);

-- Seguridad: cada usuario solo accede a lo suyo
do $$
declare t text;
begin
  foreach t in array array['carreras','actividades','bienestar','sensaciones','sesiones_plan','rutas','material'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "solo_mis_datos" on public.%I for all using (usuario = auth.uid()) with check (usuario = auth.uid())', t);
  end loop;
end $$;

alter table public.perfiles enable row level security;
create policy "solo_mi_perfil" on public.perfiles for all using (id = auth.uid()) with check (id = auth.uid());
