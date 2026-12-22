// Puras y sin dependencias de React/Vite: se prueban con `node --test`.
import { formatearFecha } from "./fecha.js";

export const ROLES_ASISTENTE = [
  "admin", "jefatura", "planner", "coordinadora",
  "asistente", "supervisor", "facturacion", "almacenero",
];

export const puedeUsarAsistente = (rol) => ROLES_ASISTENTE.includes(rol);

export const RUTAS_MODULO = {
  ot: "/ordenes-trabajo",
  guias: "/facturacion-electronica/guias",
  oc: "/ordenes-compra",
  cotizaciones: "/cotizaciones",
};

export function destinoDeEnlace(enlace) {
  if (!enlace?.id || !Object.hasOwn(RUTAS_MODULO, enlace.modulo)) return null;
  return { ruta: RUTAS_MODULO[enlace.modulo], state: { abrirDocumento: enlace.id } };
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

// El provider vive sobre las rutas y no se remonta: compara el token de la sesión con el último consultado.
export function debeConsultarEstado({ tokenActual, tokenConsultado }) {
  if (!tokenActual) return tokenConsultado ? "limpiar" : "nada";
  return tokenActual === tokenConsultado ? "nada" : "consultar";
}
