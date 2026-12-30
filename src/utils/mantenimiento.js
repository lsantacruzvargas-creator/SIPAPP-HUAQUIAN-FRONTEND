import { fetchAuth, mensajeError } from "./fetchAuth";
import { formatearFecha } from "./fecha";

// Mismas unidades que Backend/src/utils/planificacion.js.
export const UNIDADES = {
  tiempo: { dias: ["día", "días"], semanas: ["semana", "semanas"], meses: ["mes", "meses"], anios: ["año", "años"] },
  contador: { horas: ["hora", "horas"], ciclos: ["ciclo", "ciclos"], km: ["km", "km"] },
};
const NOMBRES = { ...UNIDADES.tiempo, ...UNIDADES.contador };
export const numero = (v) => Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const nombreUnidad = (unidad, n = 2) => NOMBRES[unidad]?.[n === 1 ? 0 : 1] || unidad;
export const frecuencia = (p) => `Cada ${p.valor === 1 ? "" : `${numero(p.valor)} `}${nombreUnidad(p.unidad, p.valor)}`;

// "YYYY-MM-DD" a fecha visible, sin pasar por la zona horaria del navegador.
export const fechaYMD = (ymd, opts) => formatearFecha(`${ymd}T05:00:00.000Z`, opts);
export const cuandoToca = (ciclo, unidad) => {
  if (!ciclo) return "Sin próximos ciclos";
  if (ciclo.objetivo == null) return fechaYMD(ciclo.fecha);
  const estimada = ciclo.toca ? "" : ciclo.fecha ? `, aprox. ${fechaYMD(ciclo.fecha)}` : "";
  return `${numero(ciclo.lecturaObjetivo)} ${nombreUnidad(unidad)}${estimada}`;
};

const ROLES_COSTOS = ["admin", "jefatura"];
export const veCostos = (rol) => ROLES_COSTOS.includes(rol);

// Devuelve los datos o lanza un Error con el mensaje del servidor; `estado` es su código HTTP y `datos`, lo que respondió.
export async function api(ruta, method = "GET", body) {
  let res;
  try {
    res = await fetchAuth(ruta, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  } catch {
    throw new Error("Error de conexión con el servidor.");
  }
  if (!res.ok) {
    const datos = await res.clone().json().catch(() => ({}));
    throw Object.assign(new Error(await mensajeError(res, "No se pudo completar.")), { estado: res.status, datos });
  }
  return res.json();
}
