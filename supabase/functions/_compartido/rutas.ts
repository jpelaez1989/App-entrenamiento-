// Elegir la ruta que mejor encaja con el entreno y exportarla a GPX.

export type Objetivo = { distancia_m: number; desnivel_m?: number | null };
export type Candidata = { distancia_m: number; desnivel_pos_m: number; puntos: number[][] }; // [lon, lat, alt]

export const PERFILES: Record<string, string> = {
  asfalto: "foot",
  sendero: "hike",
  carretera: "racingbike",
  gravel: "bike",
  btt: "mtb",
};

/** Puntuación: 0 = perfecta. Penaliza el error relativo de distancia y de desnivel. */
export function puntuar(c: Candidata, o: Objetivo): number {
  const errDist = Math.abs(c.distancia_m - o.distancia_m) / o.distancia_m;
  let errDesn = 0;
  if (o.desnivel_m != null && o.desnivel_m > 0) {
    errDesn = Math.abs(c.desnivel_pos_m - o.desnivel_m) / o.desnivel_m;
  } else if (o.desnivel_m === 0) {
    // se pidió llano: castigar cada 100 m de subida
    errDesn = c.desnivel_pos_m / 100 * 0.1;
  }
  return errDist + errDesn;
}

export function mejorRuta(cands: Candidata[], o: Objetivo): Candidata | null {
  if (!cands.length) return null;
  return [...cands].sort((a, b) => puntuar(a, o) - puntuar(b, o))[0];
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]!));

export function aGpx(nombre: string, puntos: number[][]): string {
  const trkpts = puntos
    .map(([lon, lat, alt]) => `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${alt != null ? `<ele>${alt.toFixed(1)}</ele>` : ""}</trkpt>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="App de entrenamiento" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${esc(nombre)}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>
`;
}
