import { useMemo, useState } from "react";
import { useCarga } from "../../utils/useCarga";
import { TIPOS, CLASES_ARCHIVO, CONTADORES, armarArbol, filtrarArbol, caminoDe } from "../../utils/activos";
import { formatearFecha } from "../../utils/fecha";
import { formatoTamano } from "../../utils/archivos";
import { numero } from "../../utils/mantenimiento";
import { descargarDeEquipo, conAviso } from "../../utils/portal";
import ArbolActivos from "../ArbolActivos";
import ErrorCarga from "../ErrorCarga";
import Documento from "./Documento";
import Proximos from "./Proximos";

const MOVIMIENTO = { traslado: "Se trasladó", baja: "Se dio de baja", alta: "Volvió al servicio" };

function Archivo({ equipo, archivo }) {
  const [ocupado, setOcupado] = useState(false);
  const bajar = async () => { setOcupado(true); await conAviso(() => descargarDeEquipo(equipo, archivo)); setOcupado(false); };
  return (
    <li className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 basis-48 flex-1">
        <p className="text-sm font-medium text-gray-900 break-words">{archivo.nombre}</p>
        <p className="text-sm text-gray-600">{[CLASES_ARCHIVO[archivo.clase], archivo.version && `versión ${archivo.version}`, formatoTamano(archivo.tamano), formatearFecha(archivo.fecha)].filter(Boolean).join(", ")}</p>
      </div>
      <button type="button" onClick={bajar} disabled={ocupado} className="btn-secondary min-h-11 disabled:opacity-60" aria-label={`Descargar ${archivo.nombre}`}>{ocupado ? "Un momento…" : "Descargar"}</button>
    </li>
  );
}

function Seccion({ titulo, vacio, hay, children }) {
  return (
    <section className="border-t border-gray-100 pt-4 mt-4">
      <h3 className="text-base font-semibold text-gray-900">{titulo}</h3>
      {hay ? children : <p className="text-sm text-gray-600 py-2">{vacio}</p>}
    </section>
  );
}

function Ficha({ id, camino }) {
  const { datos: e, error, reintentar } = useCarga(`/portal/equipos/${id}`);
  if (error) return <ErrorCarga mensaje={error} onReintentar={reintentar} className="" />;
  if (!e) return <p className="text-sm text-gray-500">Cargando…</p>;
  const datos = [
    ["Código", e.codigo], ["TAG", e.tag], ["Marca", e.marca], ["Modelo", e.modelo], ["Serie", e.serie], ["Potencia", e.potencia],
    ["Criticidad", e.criticidad], ["Fabricación", e.fechaFabricacion && formatearFecha(e.fechaFabricacion)], ["Instalación", e.fechaInstalacion && formatearFecha(e.fechaInstalacion)],
    ...e.contadores.map((c) => [CONTADORES[c.tipo], `${numero(c.valor)} al ${formatearFecha(c.fecha)}`]),
  ].filter(([, v]) => v);
  return (
    <>
      <p className="text-sm text-gray-600">{camino.map((n) => n.nombre).join(" / ")}</p>
      <h2 className="text-xl font-bold text-gray-900 break-words">{e.nombre}</h2>
      <p className="text-sm text-gray-600">{TIPOS[e.tipo]?.nombre}{e.activo ? "" : ", dado de baja"}</p>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
        {datos.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-gray-500">{k}</dt><dd className="text-sm font-medium text-gray-900 break-words">{v}</dd></div>)}
      </dl>
      <Seccion titulo="Próximos mantenimientos" hay={e.proximos.length > 0} vacio="No tiene mantenimientos previstos para los próximos 12 meses."><Proximos proximos={e.proximos} /></Seccion>
      <Seccion titulo="Manuales y archivos" hay={e.archivos.length > 0} vacio="Este equipo todavía no tiene archivos publicados.">
        <ul className="divide-y divide-gray-100">{e.archivos.map((a) => <Archivo key={a._id} equipo={e} archivo={a} />)}</ul>
      </Seccion>
      <Seccion titulo="Historial" hay={e.documentos.length + e.movimientos.length > 0} vacio="Todavía no hay trabajos ni documentos de este equipo.">
        <ul className="divide-y divide-gray-100">
          {[...e.documentos, ...e.movimientos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).map((d) => (
            d.accion ? <li key={d._id} className="py-3 text-sm text-gray-700">{MOVIMIENTO[d.accion]}, {formatearFecha(d.fecha)}</li> : <Documento key={d._id} doc={d} />
          ))}
        </ul>
      </Seccion>
    </>
  );
}

export default function Equipos({ seleccion, onElegir }) {
  const { datos, error, reintentar } = useCarga("/portal/equipos");
  const [busqueda, setBusqueda] = useState("");
  const { plantas, activos } = datos || { plantas: [], activos: [] };
  const arbol = useMemo(() => filtrarArbol(armarArbol(plantas, activos), busqueda), [plantas, activos, busqueda]);
  const elegido = activos.find((a) => a._id === seleccion);
  const camino = elegido ? caminoDe(elegido, activos, plantas) : [];
  const planta = plantas.find((p) => p._id === seleccion);
  const enPlanta = planta && activos.filter((a) => a.planta === planta._id).length;

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Equipos</h1>
      <p className="text-sm text-gray-600 mb-4">Elige un equipo para ver sus manuales, su próximo mantenimiento y su historial.</p>
      {error && <ErrorCarga mensaje={error} onReintentar={reintentar} />}
      {!error && !datos && <p className="text-sm text-gray-500">Cargando…</p>}
      {datos && activos.length === 0 && <p className="card text-sm text-gray-600">Todavía no hay equipos registrados para tu usuario. Comunícate con Huaquian.</p>}
      {activos.length > 0 && (
        <div className="grid gap-4 md:grid-cols-[20rem_minmax(0,1fr)] items-start">
          <section aria-label="Árbol de equipos" className={`card !p-3 md:max-h-[75vh] md:overflow-y-auto ${elegido ? "hidden md:block" : ""}`}>
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar equipo" placeholder="Buscar por nombre, código, TAG o serie" className="input-field min-h-11 mb-2" />
            {arbol.length === 0 && <p className="text-sm text-gray-600 p-2">Ningún equipo coincide con la búsqueda.</p>}
            <ArbolActivos arbol={arbol} seleccion={seleccion} onElegir={(n) => onElegir(n._id)} desplegarTodo={!!busqueda.trim()} ruta={camino.map((n) => n._id)} />
          </section>
          <section aria-label="Ficha del equipo" className={`card ${elegido ? "" : "hidden md:block"}`}>
            {elegido && <button type="button" onClick={() => onElegir("")} className="md:hidden text-sm text-blue-700 min-h-11">← Volver a los equipos</button>}
            {elegido ? <Ficha key={elegido._id} id={elegido._id} camino={camino} /> : <p className="text-sm text-gray-600">
              {planta ? `${planta.nombre} tiene ${enPlanta === 1 ? "1 equipo" : `${enPlanta} equipos`}. Elige uno para ver su ficha.` : seleccion ? "Ese equipo ya no está disponible." : "Elige un equipo de la lista."}
            </p>}
          </section>
        </div>
      )}
    </>
  );
}
