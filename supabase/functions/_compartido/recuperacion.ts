// Cálculo de la recuperación del día y ajuste del entreno.
// Método: la VFC de hoy y su media de 7 días se comparan con tu rango normal
// de los últimos 30 días (media ± 0,75 desviaciones del logaritmo de la rMSSD),
// junto al pulso en reposo, las horas de sueño y tus sensaciones.

export type DiaBienestar = {
  fecha: string; // AAAA-MM-DD
  sueno_s?: number | null;
  fc_reposo?: number | null;
  vfc_rmssd?: number | null;
};

export type Sensaciones = {
  energia?: number | null; // 1 (muy baja) a 5 (muy alta)
  agujetas?: number | null; // 1 (nada) a 5 (muchas)
  estres?: number | null; // 1 (nada) a 5 (mucho)
  molestia?: string | null;
  sintomas_ciclo?: number | null; // 0 (ninguno) a 5 (muy fuertes), solo si la atleta registra el ciclo
};

export type Semaforo = "verde" | "ambar" | "rojo";

export type Recuperacion = {
  semaforo: Semaforo;
  puntos: number; // 0 = perfecto; cuanto más alto, peor
  motivos: string[];
  datos: {
    vfc_hoy?: number;
    vfc_media7?: number;
    vfc_rango?: [number, number];
    fc_reposo_hoy?: number;
    fc_reposo_base?: number;
    sueno_h?: number;
  };
  faltan_datos: boolean;
};

const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const desviacion = (v: number[]) => {
  const m = media(v);
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1));
};
const redondear = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** historial: días anteriores a hoy (hasta 30), en cualquier orden. */
export function calcularRecuperacion(
  hoy: DiaBienestar,
  historial: DiaBienestar[],
  sensaciones?: Sensaciones | null,
): Recuperacion {
  const motivos: string[] = [];
  const datos: Recuperacion["datos"] = {};
  let puntos = 0;
  let senalesMedidas = 0;

  const previos = historial
    .filter((d) => d.fecha < hoy.fecha)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 30);

  // 1. Variabilidad cardiaca (VFC)
  const vfcPrevias = previos.map((d) => d.vfc_rmssd).filter((x): x is number => !!x && x > 0);
  if (hoy.vfc_rmssd && vfcPrevias.length >= 7) {
    senalesMedidas++;
    const ln = vfcPrevias.map(Math.log);
    const m30 = media(ln);
    const sd30 = desviacion(ln);
    const bajo = m30 - 0.75 * sd30;
    const alto = m30 + 0.75 * sd30;
    const ult7 = [Math.log(hoy.vfc_rmssd), ...ln.slice(0, 6)];
    const m7 = media(ult7);
    const lnHoy = Math.log(hoy.vfc_rmssd);
    datos.vfc_hoy = redondear(hoy.vfc_rmssd);
    datos.vfc_media7 = redondear(Math.exp(m7));
    datos.vfc_rango = [redondear(Math.exp(bajo)), redondear(Math.exp(alto))];

    if (m7 < bajo) {
      puntos += 2;
      motivos.push("Tu VFC de la última semana está por debajo de tu rango normal: el cuerpo acumula fatiga.");
    } else if (lnHoy < m30 - 1.5 * sd30) {
      puntos += 2;
      motivos.push("Tu VFC de esta noche ha caído mucho respecto a lo habitual.");
    } else if (lnHoy < bajo) {
      puntos += 1;
      motivos.push("Tu VFC de esta noche está algo baja.");
    }
  } else if (hoy.vfc_rmssd) {
    motivos.push("Aún no hay 7 noches de VFC para conocer tu rango normal.");
  }

  // 2. Pulso en reposo
  const fcPrevias = previos.map((d) => d.fc_reposo).filter((x): x is number => !!x && x > 0);
  if (hoy.fc_reposo && fcPrevias.length >= 5) {
    senalesMedidas++;
    const base = media(fcPrevias);
    datos.fc_reposo_hoy = hoy.fc_reposo;
    datos.fc_reposo_base = redondear(base);
    const dif = hoy.fc_reposo - base;
    if (dif >= 7) {
      puntos += 2;
      motivos.push(`Tu pulso en reposo está ${Math.round(dif)} pulsaciones por encima de lo normal (posible fatiga, mal descanso o inicio de enfermedad).`);
    } else if (dif >= 4) {
      puntos += 1;
      motivos.push(`Tu pulso en reposo está ${Math.round(dif)} pulsaciones por encima de lo normal.`);
    }
  }

  // 3. Sueño
  if (hoy.sueno_s) {
    senalesMedidas++;
    const h = hoy.sueno_s / 3600;
    datos.sueno_h = redondear(h);
    if (h < 5) {
      puntos += 2;
      motivos.push(`Has dormido solo ${redondear(h)} horas.`);
    } else if (h < 6.5) {
      puntos += 1;
      motivos.push(`Has dormido ${redondear(h)} horas, algo menos de lo recomendable.`);
    }
  }

  // 4. Sensaciones
  if (sensaciones) {
    if (sensaciones.energia != null && sensaciones.energia <= 2) {
      puntos += 1;
      motivos.push("Te notas con poca energía.");
    }
    if (sensaciones.agujetas != null && sensaciones.agujetas >= 4) {
      puntos += 1;
      motivos.push("Tienes bastantes agujetas.");
    }
    if (sensaciones.estres != null && sensaciones.estres >= 4) {
      puntos += 1;
      motivos.push("Estás con mucho estrés, y eso también cansa.");
    }
    if (sensaciones.sintomas_ciclo != null && sensaciones.sintomas_ciclo >= 3) {
      // Manual, apartado 11 H: se ajusta por síntomas del día (≥3/5 = señal amarilla), nunca por calendario.
      puntos += 2;
      motivos.push("Hoy tienes síntomas del ciclo bastante molestos: mejor bajar la intensidad.");
    }
    if (sensaciones.molestia && sensaciones.molestia.trim()) {
      puntos += 2;
      motivos.push(`Has indicado una molestia: ${sensaciones.molestia.trim()}. Mejor no forzar.`);
    }
  }

  const semaforo: Semaforo = puntos >= 4 ? "rojo" : puntos >= 2 ? "ambar" : "verde";
  if (semaforo === "verde" && motivos.length === 0 && senalesMedidas > 0) {
    motivos.push("Tus datos de recuperación están dentro de lo normal.");
  }
  return { semaforo, puntos, motivos, datos, faltan_datos: senalesMedidas === 0 && !sensaciones };
}

// ---------------------------------------------------------------------------

export type Sesion = {
  deporte: string;
  tipo: string;
  titulo: string;
  descripcion?: string | null;
  duracion_min?: number | null;
  distancia_km?: number | null;
  desnivel_m?: number | null;
  zona_objetivo?: string | null;
};

const INTENSAS = new Set(["series", "tempo", "umbral", "subidas", "fartlek", "test", "competicion", "vo2"]);

/** Devuelve la sesión ajustada según el semáforo (o la misma si no hay que tocarla). */
export function ajustarSesion(sesion: Sesion, rec: Recuperacion): { sesion: Sesion; ajustada: boolean; motivo?: string } {
  if (sesion.tipo === "descanso" || rec.semaforo === "verde") return { sesion, ajustada: false };

  const intensa = INTENSAS.has(sesion.tipo);
  const recortar = (n: number | null | undefined, f: number) => (n == null ? n : Math.round(n * f * 10) / 10);

  if (rec.semaforo === "rojo") {
    if (intensa || (sesion.duracion_min ?? 0) > 60) {
      return {
        ajustada: true,
        motivo: "Recuperación baja: cambiamos la sesión por algo muy suave para que asimiles el trabajo.",
        sesion: {
          ...sesion,
          tipo: "recuperacion",
          titulo: "Recuperación activa",
          descripcion: "30 a 40 minutos muy suaves (zona 1), o descanso total si te encuentras mal. Mañana volvemos a mirar tus datos.",
          duracion_min: Math.min(40, sesion.duracion_min ?? 40),
          distancia_km: null,
          desnivel_m: null,
          zona_objetivo: "Z1",
        },
      };
    }
    return {
      ajustada: true,
      motivo: "Recuperación baja: acortamos la sesión a la mitad y todo suave.",
      sesion: { ...sesion, duracion_min: recortar(sesion.duracion_min, 0.5), distancia_km: recortar(sesion.distancia_km, 0.5), desnivel_m: recortar(sesion.desnivel_m, 0.5), zona_objetivo: "Z1" },
    };
  }

  // Ámbar
  if (intensa) {
    return {
      ajustada: true,
      motivo: "Recuperación justa: hoy cambiamos la calidad por un rodaje aeróbico. La sesión intensa se mueve a otro día.",
      sesion: {
        ...sesion,
        tipo: "rodaje",
        titulo: "Rodaje aeróbico",
        descripcion: "Ritmo cómodo en el que puedas hablar (zona 2).",
        duracion_min: recortar(sesion.duracion_min, 0.8),
        distancia_km: recortar(sesion.distancia_km, 0.8),
        zona_objetivo: "Z2",
      },
    };
  }
  return {
    ajustada: true,
    motivo: "Recuperación justa: recortamos un 25 % el volumen.",
    sesion: { ...sesion, duracion_min: recortar(sesion.duracion_min, 0.75), distancia_km: recortar(sesion.distancia_km, 0.75), desnivel_m: recortar(sesion.desnivel_m, 0.75) },
  };
}
