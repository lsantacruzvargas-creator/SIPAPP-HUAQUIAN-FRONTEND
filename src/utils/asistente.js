// Puras y sin dependencias de React/Vite: se prueban con `node --test`.
import { formatearFecha } from "./fecha.js";

export const ROLES_ASISTENTE = [
  "admin", "jefatura", "planner", "coordinadora",
  "asistente", "supervisor", "facturacion", "almacenero",
];

export const puedeUsarAsistente = (rol) => ROLES_ASISTENTE.includes(rol);

export const asistenteVisible = (disponible, rol) => disponible === true && puedeUsarAsistente(rol);

export const RUTAS_MODULO = {
  ot: "/ordenes-trabajo",
  guias: "/facturacion-electronica/guias",
  oc: "/ordenes-compra",
  cotizaciones: "/cotizaciones",
  cpe: "/facturacion-electronica",
};

// `modulo` viene del backend: Object.hasOwn evita que "constructor" o "toString" den una ruta.
export const rutaDeModulo = (modulo) => (Object.hasOwn(RUTAS_MODULO, modulo) ? RUTAS_MODULO[modulo] : null);

export function destinoDeEnlace(enlace) {
  const ruta = rutaDeModulo(enlace?.modulo);
  if (!enlace?.id || !ruta) return null;
  return { ruta, state: { abrirDocumento: enlace.id } };
}

// Solo ISO completa: un código o texto libre no debe interpretarse como fecha.
const ISO_COMPLETA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const DD_MM_AAAA = { day: "2-digit", month: "2-digit", year: "numeric" };

export function formatoCelda(valor) {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "boolean") return valor ? "sí" : "no";
  if (typeof valor === "string" && ISO_COMPLETA.test(valor) && !Number.isNaN(Date.parse(valor))) {
    return formatearFecha(valor, DD_MM_AAAA);
  }
  return String(valor);
}

// Excel interpreta como fórmula el texto que empieza por estos caracteres.
const INICIO_FORMULA = /^[=+\-@]/;

export function filasParaExcel(columnas, filas) {
  const celda = (valor) => {
    if (typeof valor === "number") return valor;
    const texto = formatoCelda(valor);
    return INICIO_FORMULA.test(texto) ? `'${texto}` : texto;
  };
  return [
    columnas.map((c) => c.etiqueta),
    ...filas.map((fila) => columnas.map((c) => celda(fila[c.clave]))),
  ];
}

// La cadena de un documento no es un reporte del catálogo: el backend no sabe exportarla.
export function contextoExportacion(mensaje, bloque) {
  if (!bloque?.reporte || bloque.reporte === "documento") return null;
  if (mensaje.aclaracion) return null;
  if (mensaje.intencion === "resumen") return { intencion: "reporte", reporte: bloque.reporte };
  if (mensaje.intencion === "reporte" || mensaje.intencion === "consulta") return mensaje.contexto ?? null;
  return null;
}

// Quitar un filtro (✕ de un chip) es reenviar el contexto sin él; entidad, reporte e intención no se quitan.
export function contextoSinFiltro(contexto, campo) {
  if (!contexto) return null;
  const campos = campo === "fecha" ? ["fecha", "fechaDesde", "fechaHasta"] : [campo];
  const copia = { ...contexto };
  for (const c of campos) {
    if (c !== "entidad" && c !== "reporte" && c !== "intencion" && Object.hasOwn(copia, c)) copia[c] = null;
  }
  return copia;
}

export const chipsQuitables = (aplicado) =>
  (Array.isArray(aplicado) ? aplicado : []).filter((chip) => chip?.quitable === true && typeof chip.campo === "string");

// Lo que llega en `aplicado` se dibuja como texto: un elemento nulo o sin valor rompería la línea "Consulté".
export const chipsVisibles = (aplicado) =>
  (Array.isArray(aplicado) ? aplicado : []).filter((chip) => chip !== null && typeof chip === "object" && chip.valor != null);

// Empresa ambigua: cada opción es una razón social. Las respuestas anteriores no traen la lista.
export const opcionesEmpresaDe = (r) =>
  (Array.isArray(r?.opcionesEmpresa) ? r.opcionesEmpresa.filter((s) => typeof s === "string" && s.trim()) : []);

// Elegir una empresa es re-ejecutar el mismo contexto con su razón social exacta, sin pasar por el modelo: los demás
// filtros y la fecha se conservan.
export function contextoConEmpresa(contexto, razonSocial) {
  if (!contexto || typeof razonSocial !== "string" || !razonSocial.trim()) return null;
  return { ...contexto, empresa: razonSocial };
}

export const nombreArchivoExcel = (reporte, hoy) => `asistente-${reporte}-${hoy.replaceAll("-", "")}.xlsx`;

// El provider vive sobre las rutas y no se remonta: compara el token de la sesión con el último consultado.
export function debeConsultarEstado({ tokenActual, tokenConsultado }) {
  if (!tokenActual) return tokenConsultado ? "limpiar" : "nada";
  return tokenActual === tokenConsultado ? "nada" : "consultar";
}

// El enlace va sobre lo que identifica al documento (en la cadena, "OT ›" en la primera columna no lo
// hace); si el bloque no tiene columna de código, en la primera.
export function columnaDeEnlace(columnas) {
  return Math.max(0, columnas.findIndex((c) => c.clave === "codigo"));
}
