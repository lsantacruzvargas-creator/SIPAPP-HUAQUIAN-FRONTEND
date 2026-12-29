import { useState } from "react";
import { useCarga } from "../../utils/useCarga";
import { usePaginacion } from "../../utils/usePaginacion";
import { TIPOS_DOCUMENTO } from "../../utils/portal";
import ErrorCarga from "../ErrorCarga";
import Paginacion from "../Paginacion";
import Documento from "./Documento";

const normal = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Documentos() {
  const { datos, error, reintentar } = useCarga("/portal/documentos");
  const [tipo, setTipo] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const q = normal(busqueda).trim();
  const lista = datos || [];
  const encontrados = lista.filter((d) => normal([d.numero, d.titulo, ...d.equipos.map((e) => e.nombre)].join(" ")).includes(q));
  const pag = usePaginacion(encontrados.filter((d) => !tipo || d.tipo === tipo));

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Documentos</h1>
      <p className="text-sm text-gray-600 mb-4">Órdenes de trabajo, cotizaciones, órdenes de compra e informes de tus equipos.</p>
      {error && <ErrorCarga mensaje={error} onReintentar={reintentar} />}
      {!error && !datos && <p className="text-sm text-gray-500">Cargando…</p>}
      {datos && (
        <>
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar documento" placeholder="Buscar por número, trabajo o equipo" className="input-field min-h-11 mb-3" />
          <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Tipo de documento">
            {["", ...Object.keys(TIPOS_DOCUMENTO)].map((t) => (
              <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)}
                className={`text-sm px-3 min-h-11 rounded-lg border ${tipo === t ? "bg-blue-700 border-blue-700 text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}>
                {t ? TIPOS_DOCUMENTO[t][1] : "Todos"} ({encontrados.filter((d) => !t || d.tipo === t).length})
              </button>
            ))}
          </div>
          <div className="card">
            {pag.total === 0 && (
              <p className="text-sm text-gray-600">{lista.length ? "Ningún documento coincide. Prueba con otra palabra o elige Todos." : "Todavía no hay documentos de tus equipos."}</p>
            )}
            <ul className="divide-y divide-gray-100">{pag.visibles.map((d) => <Documento key={d._id} doc={d} />)}</ul>
            <Paginacion {...pag} />
          </div>
        </>
      )}
    </>
  );
}
