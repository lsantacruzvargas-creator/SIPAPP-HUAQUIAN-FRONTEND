// Mismos grupos que Backend/src/middleware/permisos.js: acá deciden qué se ofrece, el servidor los vuelve a revisar.
import { nombreEmpresa, sinTildes } from "./activos";
import { comprimirFoto } from "./comprimirFoto";
import { mensajeError, uploadAuth } from "./fetchAuth";
import { ROLES_TECNICO } from "./roles";

export const ROLES_KNOW_HOW = ["admin", "jefatura", "coordinadora", "planner", "supervisor", "asistente", "proyectos", ...ROLES_TECNICO];
// Catálogo, clasificar, enlazar y unir.
export const puedeOrdenar = (rol) => ["admin", "jefatura", "coordinadora", "planner", "supervisor"].includes(rol);
// Los que llenan informes técnicos.
export const puedeRepetir = (rol) => ["admin", "jefatura", "planner", "coordinadora", ...ROLES_TECNICO].includes(rol);
export const apruebaProcedimientos = (rol) => ["admin", "jefatura", "planner", "coordinadora"].includes(rol);
// Solo ven en Órdenes de Trabajo las que tienen asignadas: para las demás no se ofrece el enlace.
export const abreOT = (rol) => !["tecnico_prueba", "tecnico_intervencion"].includes(rol);

export const AREAS = { mantenimiento: "Mantenimiento y reparación", pruebas: "Pruebas", servomotores: "Servomotores", proyectos: "Proyectos" };
export const NIVELES_FAMILIA = 4;
export const clave = (v) => sinTildes(v).replace(/[^a-z0-9]/g, "");
export const nombreEquipo = (e) => (e.serie ? `Serie ${e.serie}` : `Sin serie, ${e.codigo}`);
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true });
export const hijasDe = (familias, padre) => familias.filter((f) => (f.padre || null) === padre).sort(porNombre);
// Las familias en el orden del árbol, cada una con su nivel y su ruta escrita.
export function familiasEnOrden(familias, padre = null, nivel = 0, antes = "") {
  if (nivel > NIVELES_FAMILIA) return [];
  return hijasDe(familias, padre).flatMap((f) => {
    const ruta = antes ? `${antes} › ${f.nombre}` : f.nombre;
    return [{ ...f, nivel, ruta }, ...familiasEnOrden(familias, f._id, nivel + 1, ruta)];
  });
}

const coincide = (textos, q) => {
  const junto = clave(q); // "1FK 7063" encuentra "1FK-7063"
  return textos.some((v) => sinTildes(v).includes(sinTildes(q).trim()) || (junto && clave(v).includes(junto)));
};

// Marca › familias › modelo › equipo. Solo las ramas con modelos; lo que coincide trae todo lo que contiene.
export function armarCatalogo({ marcas, familias, modelos, equipos }, { marca = "", familia = "", busqueda = "" } = {}) {
  const q = busqueda.trim();
  const deModelo = new Map();
  equipos.forEach((e) => deModelo.set(e.modelo, [...(deModelo.get(e.modelo) || []), e]));
  const nodoEquipo = (e) => ({ _id: e._id, tipo: "equipo", nombre: nombreEquipo(e), detalle: nombreEmpresa(e.empresa), codigo: "", activo: true, hijos: [], textos: [e.serie, e.codigo, e.activo?.tag, e.activo?.codigo, nombreEmpresa(e.empresa)] });
  const nodoModelo = (m) => {
    const hijos = (deModelo.get(m._id) || []).map(nodoEquipo).sort(porNombre);
    return { _id: m._id, tipo: "modelo", nombre: m.nombre, codigo: hijos.length ? "" : "sin equipos", activo: true, hijos, textos: [m.nombre, ...m.alias, ...m.unidos.map((u) => u.nombre)] };
  };
  const rama = (marcaId, padre, nivel = 0) => (nivel > NIVELES_FAMILIA ? [] : hijasDe(familias, padre).flatMap((f) => {
    const hijos = [
      ...rama(marcaId, f._id, nivel + 1),
      ...modelos.filter((m) => m.marca === marcaId && m.familia === f._id).map(nodoModelo).sort(porNombre),
    ];
    return hijos.length ? [{ _id: `${marcaId}/${f._id}`, familia: f._id, tipo: "familia", nombre: f.nombre, codigo: "", activo: true, hijos, textos: [f.nombre] }] : [];
  }));
  const deFamilia = (nodos) => nodos.flatMap((n) => {
    if (n.familia === familia) return [n];
    const hijos = n.tipo === "familia" ? deFamilia(n.hijos) : [];
    return hijos.length ? [{ ...n, hijos }] : [];
  });
  const buscar = (nodos) => nodos.flatMap((n) => {
    if (coincide(n.textos, q)) return [n];
    const hijos = buscar(n.hijos);
    return hijos.length ? [{ ...n, hijos }] : [];
  });
  const arbol = marcas.filter((m) => !marca || m._id === marca).flatMap((m) => {
    const hijos = familia ? deFamilia(rama(m._id, null)) : rama(m._id, null);
    return hijos.length ? [{ _id: m._id, tipo: "marca", nombre: m.nombre, codigo: "", activo: true, hijos, textos: [m.nombre] }] : [];
  });
  return q ? buscar(arbol) : arbol;
}
// Los nodos que hay que abrir para ver `id`.
export function caminoHasta(arbol, id) {
  for (const n of arbol) {
    if (n._id === id) return [n._id];
    const resto = caminoHasta(n.hijos, id);
    if (resto.length) return [n._id, ...resto];
  }
  return [];
}

// Si la OT lleva escrita la serie de otro equipo. "S/N" y parecidos no dicen nada.
export const esOtraSerie = (escrita, serie) => /\d/.test(escrita || "") && clave(escrita) !== clave(serie || "");
// Lo que un informe nuevo toma de su OT, con los datos del equipo elegido.
export const ordenConEquipo = (orden, equipo) => {
  const otra = esOtraSerie(orden.equipoSerie, equipo.serie);
  const suyo = (campo) => (otra ? "" : orden[campo] || "");
  return {
    ...orden, equipoMarca: equipo.marca, equipoModelo: equipo.modelo, equipoSerie: equipo.serie,
    equipoTag: equipo.tag || suyo("equipoTag"), equipoPotencia: suyo("equipoPotencia"), equipoCodigo: suyo("equipoCodigo"),
  };
};

// Un procedimiento con sus pasos sin marcar, como los guarda el informe que se hace con él.
export const comoGuia = ({ _id, nombre, version, recursos, tipoInforme, bloques, pasos }) => ({
  _id, nombre, version, recursos, tipoInforme, bloques, pasos: pasos.map((p) => ({ ...p, clave: p._id, estado: "", motivo: "" })),
});

// Si ya se eligió cada dato en que la ficha del activo y el equipo no coinciden (Diferencias.jsx).
export const resuelto = ({ serie, modelo }, valor) => (!serie || !!valor.serie) && (!modelo || !!valor.aceptaModelo);

// Sube uno por uno. Devuelve lo que no subió, con su causa.
export async function subirArchivos(ruta, archivos, alAvanzar = () => {}) {
  const mal = [];
  for (const [i, archivo] of archivos.entries()) {
    alAvanzar(`Subiendo ${i + 1} de ${archivos.length}: ${archivo.name}`);
    const fd = new FormData();
    fd.append("archivo", archivo.type.startsWith("image/") ? await comprimirFoto(archivo) : archivo);
    const res = await uploadAuth(ruta, fd).catch(() => null);
    if (!res?.ok) mal.push({ archivo, causa: res ? await mensajeError(res, "Error del servidor.") : "Error de conexión." });
  }
  return mal;
}
