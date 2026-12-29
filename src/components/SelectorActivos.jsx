import { useEffect, useMemo, useState } from "react";
import { armarArbol, filtrarArbol } from "../utils/activos";
import { api } from "../utils/mantenimiento";
import ArbolActivos from "./ArbolActivos";

// Elige uno o varios equipos del árbol de una empresa. Devuelve los nodos marcados.
export default function SelectorActivos({ empresa, elegidos = [], onClose, onListo }) {
  const [activos, setActivos] = useState(null);
  const [marcados, setMarcados] = useState(() => new Set(elegidos));
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/activos?empresa=${empresa._id}`).then(setActivos).catch((e) => setError(e.message));
  }, [empresa._id]);
  const arbol = useMemo(() => filtrarArbol(armarArbol(empresa.plantas || [], activos || []), busqueda), [empresa, activos, busqueda]);
  const alternar = (n) => setMarcados((prev) => {
    const s = new Set(prev);
    if (!s.delete(n._id)) s.add(n._id);
    return s;
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Elegir equipos"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col h-[80vh]">
        <div className="px-6 py-4 border-b border-gray-100 space-y-3">
          <h3 className="font-semibold text-gray-800">Elegir equipos de {empresa.alias || empresa.razonSocial}</h3>
          <input autoFocus value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar equipo" placeholder="Buscar por nombre, código, TAG o serie" className="input-field" />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {error && <p role="alert" className="text-sm text-red-600 p-3">{error}</p>}
          {!activos && !error && <p className="text-sm text-gray-500 p-3">Cargando…</p>}
          {activos?.length === 0 && <p className="text-sm text-gray-500 p-3">Esta empresa todavía no tiene activos. Regístralos primero en Activos.</p>}
          {activos?.length > 0 && (
            <ArbolActivos arbol={arbol} marcados={marcados} onElegir={alternar} desplegarTodo={!!busqueda.trim()}
              deshabilitado={(n) => n.tipo === "planta" || (!n.activo && !marcados.has(n._id))} />
          )}
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
          <span className="text-sm text-gray-600 mr-auto">{marcados.size === 1 ? "1 elegido" : `${marcados.size} elegidos`}</span>
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="button" disabled={!activos} onClick={() => onListo(activos.filter((a) => marcados.has(a._id)))} className="btn-primary">Listo</button>
        </div>
      </div>
    </div>
  );
}
