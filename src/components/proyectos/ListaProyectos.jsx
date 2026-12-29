import { Link } from "react-router-dom";
import Paginacion from "../Paginacion";
import { getUsuario } from "../../utils/fetchAuth";
import { fechaYMD } from "../../utils/mantenimiento";
import { cuantos, ESTADOS, ETAPAS, TIPOS } from "../../utils/proyectos";
import { ROLES_TECNICO } from "../../utils/roles";
import { sinTildes } from "../../utils/activos";
import { usePaginacion } from "../../utils/usePaginacion";
import { AvanceEtapas } from "./RecorridoEtapas";

const FILTROS = ["q", "cliente", "etapa", "responsable", "mios", "atrasados"];
const opciones = (lista) => [...new Map(lista.filter((x) => x?._id).map((x) => [x._id, x])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

function Vacio({ estado, onNuevo }) {
  if (ROLES_TECNICO.includes(getUsuario()?.rol)) return <p>Aquí aparecen los proyectos en los que participas. Por ahora no hay ninguno en {ESTADOS[estado].toLowerCase()}.</p>;
  if (estado !== "activo") return <p>No hay proyectos {ESTADOS[estado].toLowerCase()}.</p>;
  return (
    <>
      <p>No hay proyectos activos.{onNuevo && " Puedes crear uno desde la visita al cliente, antes de cotizar."}</p>
      {onNuevo && <button type="button" onClick={onNuevo} className="btn-primary">Nuevo proyecto</button>}
    </>
  );
}

function Fila({ p, volver }) {
  const { pendientes, atrasadas, atrasado, hechas, total } = p.resumen;
  const activo = p.estado === "activo";
  return (
    <li>
      <Link to={`/proyectos/${p._id}`} state={{ volver }} className="grid gap-x-6 gap-y-2 md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)] px-4 py-4 hover:bg-gray-50">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-blue-700 break-words">{p.codigo}, {p.titulo}</p>
          <p className="text-sm text-gray-600 break-words">{[p.empresa.nombre, p.plantaNombre, p.activos.map((a) => a.nombre).join(", ")].filter(Boolean).join(", ")}</p>
          <p className="text-xs text-gray-500">{TIPOS[p.tipo].nombre}</p>
        </div>
        <div className="min-w-0 space-y-1">
          <AvanceEtapas actual={p.etapaActual} terminado={p.estado === "terminado"} />
          <p className="text-xs text-gray-500">
            {hechas} de {total} tareas hechas
            {activo && (pendientes ? `, ${pendientes === 1 ? "falta 1 punto" : `faltan ${pendientes} puntos`} para pasar de etapa` : ", lista para pasar de etapa")}
          </p>
        </div>
        <div className="min-w-0 text-sm text-gray-700 space-y-1">
          <p className="break-words">{p.responsable?.nombre || "Sin responsable"}</p>
          <p className="text-xs text-gray-500">{p.fechaComprometida ? `Entrega: ${fechaYMD(p.fechaComprometida)}` : "Sin fecha de entrega"}</p>
          {atrasado && <p className="text-xs font-semibold text-red-600">{atrasadas ? cuantos(atrasadas, "tarea atrasada", "tareas atrasadas") : "Atrasado"}</p>}
        </div>
      </Link>
    </li>
  );
}

// `proyectos`: null mientras carga. Los filtros viven en la dirección (`params`).
export default function ListaProyectos({ proyectos, estado, params, filtrar, volver, onNuevo }) {
  const f = Object.fromEntries(FILTROS.map((k) => [k, params.get(k) || ""]));
  const yo = getUsuario()?.id;
  const q = sinTildes(f.q).trim();
  const todos = proyectos || [];
  const visibles = todos.filter((p) =>
    (!q || [p.codigo, p.titulo, p.empresa.nombre, p.plantaNombre, ...p.activos.flatMap((a) => [a.nombre, a.codigo])].some((v) => sinTildes(v).includes(q)))
    && (!f.cliente || p.empresa._id === f.cliente) && (!f.etapa || p.etapaActual === f.etapa) && (!f.responsable || p.responsable?._id === f.responsable)
    && (!f.mios || p.responsable?._id === yo) && (!f.atrasados || p.resumen.atrasado));
  const pag = usePaginacion(visibles);
  const filtrando = FILTROS.some((k) => f[k]);

  const selector = (clave, etiqueta, lista) => (
    <select aria-label={etiqueta} value={f[clave]} onChange={(e) => filtrar({ [clave]: e.target.value })} className="input-field max-sm:w-[calc(50%-0.375rem)] sm:w-auto sm:max-w-56">
      <option value="">{etiqueta}: todos</option>
      {lista.map((x) => <option key={x._id} value={x._id}>{x.nombre}</option>)}
    </select>
  );
  const casilla = (clave, etiqueta) => (
    <label className="flex items-center gap-2 text-sm text-gray-700 py-2">
      <input type="checkbox" checked={!!f[clave]} onChange={(e) => filtrar({ [clave]: e.target.checked ? "1" : "" })} /> {etiqueta}
    </label>
  );

  return (
    <div className="space-y-4">
      {(todos.length > 0 || filtrando) && (
        <div className="flex flex-wrap items-center gap-3">
          <input value={f.q} onChange={(e) => filtrar({ q: e.target.value })} aria-label="Buscar proyecto" placeholder="Buscar por código, título, cliente o equipo" className="input-field sm:max-w-sm" />
          {selector("cliente", "Cliente", opciones(todos.map((p) => p.empresa)))}
          <select aria-label="Etapa" value={f.etapa} onChange={(e) => filtrar({ etapa: e.target.value })} className="input-field max-sm:w-[calc(50%-0.375rem)] sm:w-auto">
            <option value="">Etapa: todas</option>
            {ETAPAS.map((e) => <option key={e.clave} value={e.clave}>{e.nombre}</option>)}
          </select>
          {selector("responsable", "Responsable", opciones(todos.map((p) => p.responsable)))}
          {!ROLES_TECNICO.includes(getUsuario()?.rol) && casilla("mios", "Solo los míos")}
          {estado === "activo" && casilla("atrasados", "Atrasados")}
          {filtrando && <button type="button" onClick={() => filtrar(Object.fromEntries(FILTROS.map((k) => [k, ""])))} className="text-sm text-blue-600 hover:underline">Quitar filtros</button>}
        </div>
      )}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {!proyectos && <p className="px-4 py-10 text-center text-sm text-gray-500">Cargando…</p>}
        {proyectos && !visibles.length && (
          <div className="px-4 py-10 text-center text-sm text-gray-600 space-y-4">
            {todos.length ? <p>Ningún proyecto coincide con los filtros.</p> : <Vacio estado={estado} onNuevo={onNuevo} />}
          </div>
        )}
        {visibles.length > 0 && <ul className="divide-y divide-gray-100">{pag.visibles.map((p) => <Fila key={p._id} p={p} volver={volver} />)}</ul>}
        <Paginacion {...pag} />
      </div>
    </div>
  );
}
