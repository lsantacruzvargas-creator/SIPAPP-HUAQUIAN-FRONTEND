// Mismas etapas y grupos que Backend/src/utils/etapasProyecto.js y accesoProyectos.js. Dentro de un proyecto,
// qué se puede hacer lo dice el servidor en `proyecto.puede`.
import { fechaHoyLima } from "./fecha";
import { fechaYMD } from "./mantenimiento";
import { ROLES_TECNICO } from "./roles";

export const ETAPAS = [
  { clave: "levantamiento", nombre: "Levantamiento", corto: "Levantamiento" },
  { clave: "propuesta", nombre: "Propuesta", corto: "Propuesta" },
  { clave: "ingenieria", nombre: "Ingeniería y compras", corto: "Ingeniería" },
  { clave: "taller", nombre: "Desarrollo y pruebas en taller", corto: "Taller" },
  { clave: "instalacion", nombre: "Instalación y puesta en marcha", corto: "Instalación" },
  { clave: "cierre", nombre: "Cierre", corto: "Cierre" },
];
export const numeroEtapa = (clave) => ETAPAS.findIndex((e) => e.clave === clave);
export const etapaDe = (clave) => ETAPAS.find((e) => e.clave === clave);

export const TIPOS = {
  nuevo: { nombre: "Automatización nueva", detalle: "Un proceso que hoy es manual o no tiene control.", titulo: "Automatización de" },
  reemplazo: { nombre: "Reemplazo de equipo", detalle: "Cambiar un equipo desfasado, obsoleto o descontinuado.", titulo: "Reemplazo de" },
  mejora: { nombre: "Mejora o ampliación", detalle: "Agregar funciones a un sistema que sigue en uso.", titulo: "Mejora de" },
};
export const ESTADOS = { activo: "Activos", pausado: "Pausados", terminado: "Terminados", cancelado: "Cancelados" };
export const ESTADO_UNO = { activo: "Activo", pausado: "Pausado", terminado: "Terminado", cancelado: "Cancelado" };
export const CLASES = {
  foto: "Foto", plano: "Plano", programa: "Programa", parametros: "Parámetros", manual: "Manual", conformidad: "Conformidad firmada", otro: "Otro",
};

export const ROLES_CREAN = ["admin", "jefatura", "proyectos", "coordinadora", "planner", "supervisor"];
export const ROLES_PROYECTOS = [...ROLES_CREAN, "asistente", "facturacion", ...ROLES_TECNICO];
export const ROLES_PLANTILLAS = ["admin", "jefatura", "proyectos"];
export const puedeVerProyectos = (rol) => ROLES_PROYECTOS.includes(rol);

// "vence hoy", "venció el 3/1/2027" o la fecha, para lo que sigue pendiente.
export function vencimiento(ymd) {
  const hoy = fechaHoyLima();
  if (ymd < hoy) return { texto: `Atrasada: vencía el ${fechaYMD(ymd)}`, atrasada: true };
  return { texto: ymd === hoy ? "Vence hoy" : `Vence el ${fechaYMD(ymd)}`, atrasada: false };
}
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export const DOCUMENTOS = { cotizacion: { uno: "cotización", varios: "cotizaciones" }, ot: { uno: "OT", varios: "OT" } };
// Lo que entró junto con un documento enlazado.
export const resumenEnlace = ({ ots, equiposSumados, equiposOtraPlanta }) => {
  const entro = [ots && cuantos(ots, "OT", "OT"), equiposSumados && cuantos(equiposSumados, "equipo", "equipos")].filter(Boolean).join(" y ");
  return [
    entro && `También ${ots + equiposSumados === 1 ? "entró" : "entraron"} ${entro}.`,
    equiposOtraPlanta && `${cuantos(equiposOtraPlanta, "equipo es", "equipos son")} de otra planta y no se ${equiposOtraPlanta === 1 ? "agregó" : "agregaron"}.`,
  ].filter(Boolean).join(" ");
};
