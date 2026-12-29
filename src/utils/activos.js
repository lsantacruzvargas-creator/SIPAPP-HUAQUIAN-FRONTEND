// Mismas reglas que Backend/src/utils/arbolActivos.js: acá solo deciden qué se
// ofrece en pantalla, el servidor las vuelve a validar.
export const TIPOS = {
  nave:       { nombre: "Nave",       color: "text-slate-500",  chip: "bg-slate-100 text-slate-700" },
  maquina:    { nombre: "Máquina",    color: "text-indigo-600", chip: "bg-indigo-50 text-indigo-700" },
  equipo:     { nombre: "Equipo",     color: "text-blue-600",   chip: "bg-blue-50 text-blue-700" },
  subequipo:  { nombre: "Subequipo",  color: "text-violet-600", chip: "bg-violet-50 text-violet-700" },
  componente: { nombre: "Componente", color: "text-amber-600",  chip: "bg-amber-50 text-amber-700" },
};

export const HIJOS_PERMITIDOS = {
  planta: ["nave", "maquina"],
  nave: ["maquina", "equipo"],
  maquina: ["equipo", "componente"],
  equipo: ["subequipo", "componente"],
  subequipo: ["subequipo", "componente"],
  componente: [],
};

export const CRITICIDAD_CHIP = {
  A: "bg-red-50 text-red-700 border-red-200",
  B: "bg-amber-50 text-amber-700 border-amber-200",
  C: "bg-green-50 text-green-700 border-green-200",
};

// Si el fabricante todavía lo vende. Lo descontinuado y lo obsoleto son candidatos a reemplazo.
export const SITUACIONES = { vigente: "Vigente", descontinuado: "Descontinuado", obsoleto: "Obsoleto" };

export const CLASES_ARCHIVO = {
  manual: "Manual", plano: "Plano", programa: "Programa", parametros: "Parámetros", foto: "Foto", otro: "Otro",
};
// Igual que archivoVisible en Backend/src/utils/portal.js: sin marcar, solo los manuales.
export const visibleParaCliente = (archivo) => archivo.visibleCliente ?? archivo.clase === "manual";
export const CONTADORES = { horas: "Horas de operación", ciclos: "Ciclos", km: "Kilómetros" };

const ROLES_EDITAN = ["admin", "jefatura", "coordinadora", "planner", "supervisor", "asistente", "proyectos"];
const ROLES_ELIMINAN = ["admin", "jefatura", "coordinadora"];
export const puedeVerActivos = (rol) => ROLES_EDITAN.includes(rol) || String(rol).startsWith("tecnico");
export const puedeEditarActivos = (rol) => ROLES_EDITAN.includes(rol);
export const puedeEliminarEnActivos = (rol) => ROLES_ELIMINAN.includes(rol);

export const nombreEmpresa = (e) => e?.alias || e?.razonSocial || "";

export const sinTildes = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Arma el árbol desde la lista plana del servidor, con las plantas como raíces.
export function armarArbol(plantas, activos) {
  const hijosDe = new Map();
  activos.forEach((a) => {
    const clave = a.padre || `planta:${a.planta}`;
    if (!hijosDe.has(clave)) hijosDe.set(clave, []);
    hijosDe.get(clave).push(a);
  });
  const conHijos = (a) => ({ ...a, hijos: (hijosDe.get(a._id) || []).map(conHijos) });
  return plantas.map((p) => ({
    _id: p._id, tipo: "planta", nombre: p.nombre || "Planta sin nombre", codigo: "", activo: true,
    hijos: (hijosDe.get(`planta:${p._id}`) || []).map(conHijos),
  }));
}

// Deja los nodos con esa situación y el camino hasta ellos.
export function filtrarSituacion(nodos, situacion) {
  if (!situacion) return nodos;
  return nodos.flatMap((n) => {
    const hijos = filtrarSituacion(n.hijos, situacion);
    return hijos.length || (n.activo && n.situacionModelo === situacion) ? [{ ...n, hijos }] : [];
  });
}

// Deja los nodos que coinciden, con el camino hasta ellos y todo lo que contienen.
export function filtrarArbol(nodos, busqueda) {
  const q = sinTildes(busqueda).trim();
  if (!q) return nodos;
  return nodos.flatMap((n) => {
    if ([n.nombre, n.codigo, n.tag, n.serie].some((v) => sinTildes(v).includes(q))) return [n];
    const hijos = filtrarArbol(n.hijos, q);
    return hijos.length ? [{ ...n, hijos }] : [];
  });
}

export function caminoDe(activo, activos, plantas) {
  const porId = new Map(activos.map((a) => [a._id, a]));
  const camino = [];
  for (let n = porId.get(activo.padre); n; n = porId.get(n.padre)) camino.unshift(n);
  const planta = plantas.find((p) => p._id === activo.planta);
  return planta ? [{ _id: planta._id, nombre: planta.nombre }, ...camino] : camino;
}

export const valorActual = (contador) => contador.lecturas[contador.lecturas.length - 1];
