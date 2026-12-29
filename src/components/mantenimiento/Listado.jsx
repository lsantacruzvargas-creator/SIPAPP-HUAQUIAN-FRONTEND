import { useState } from "react";
import TablaScroll from "../TablaScroll";
import ErrorCarga from "../ErrorCarga";
import Paginacion from "../Paginacion";
import { usePaginacion } from "../../utils/usePaginacion";

export const EstadoActivo = ({ activo }) => (
  <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${activo ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>{activo ? "Activo" : "Desactivado"}</span>
);
const sinTildes = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// columnas: [título, (fila) => contenido]. `texto(fila)`: dónde busca; `buscarPor` se lo dice al usuario.
// `error`: por qué no cargó, con `recargar` para intentar de nuevo.
export default function Listado({ explicacion, nuevo, onNuevo, filas, columnas, texto, buscarPor, onAbrir, vacio, filtros, error, recargar }) {
  const [busqueda, setBusqueda] = useState("");
  const q = sinTildes(busqueda).trim();
  const visibles = (filas || []).filter((f) => !q || sinTildes(texto(f)).includes(q));
  const pag = usePaginacion(visibles);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600 max-w-2xl">{explicacion}</p>
        {nuevo && <button type="button" onClick={onNuevo} className="btn-primary shrink-0">{nuevo}</button>}
      </div>
      <div className="flex flex-wrap gap-3">
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder={`Buscar por ${buscarPor}`} aria-label="Buscar" className="input-field sm:max-w-sm" />
        {filtros}
      </div>
      {filas && error && <ErrorCarga mensaje={`La lista puede no estar al día. ${error}`} onReintentar={recargar} className="" />}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <TablaScroll className="overflow-x-auto" fija scrollKey={pag.pagina}>
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50 text-xs text-gray-500 border-b border-gray-200">
              <tr>{columnas.map(([t]) => <th key={t} className="px-4 py-3 text-left font-semibold">{t}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(!filas || visibles.length === 0) && (
                <tr><td colSpan={columnas.length} className="px-4 py-10 text-center text-gray-500">{!filas && error ? <ErrorCarga mensaje={error} onReintentar={recargar} className="justify-center" /> : !filas ? "Cargando…" : filas.length ? "Nada coincide con la búsqueda." : vacio}</td></tr>
              )}
              {pag.visibles.map((f) => (
                <tr key={f._id} onClick={() => onAbrir(f)} className="hover:bg-gray-50 cursor-pointer">
                  {columnas.map(([t, celda], i) => (
                    <td key={t} className="px-4 py-3 text-gray-700">
                      {i === 0 ? <button type="button" onClick={(e) => { e.stopPropagation(); onAbrir(f); }} className="font-semibold text-blue-700 hover:underline whitespace-nowrap">{celda(f)}</button> : celda(f)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TablaScroll>
        <Paginacion {...pag} />
      </div>
    </div>
  );
}
