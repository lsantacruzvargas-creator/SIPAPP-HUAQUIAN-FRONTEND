import { useState } from "react";
import { TIPOS, HIJOS_PERMITIDOS } from "../utils/activos";

const TRAZO = {
  planta: "M3 21V10l6 4v-4l6 4V4h6v17z",
  nave: "M3 21V9l9-6 9 6v12M8 21v-7h8v7",
  maquina: "M4 7h16v11H4zM8 7V4h8v3M8 12h3M15 12h1",
  equipo: "M6 6h12v12H6zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4",
  subequipo: "M8 8h8v8H8zM12 3v5M12 16v5M3 12h5M16 12h5",
  componente: "M12 8a4 4 0 100 8 4 4 0 000-8M12 3v2M12 19v2M3 12h2M19 12h2",
};

export function IconoActivo({ tipo, className = "w-4 h-4" }) {
  return (
    <svg className={`${className} shrink-0 ${TIPOS[tipo]?.color || "text-teal-600"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={TRAZO[tipo]} />
    </svg>
  );
}

function Nodo({ nodo, nivel, seleccion, marcados, onElegir, onAgregar, deshabilitado, desplegarTodo, ruta }) {
  const [abiertoManual, setAbiertoManual] = useState(null);
  // Al buscar se despliega todo; si no, planta, nave y el camino hasta el elegido. El resto, a pedido.
  const abierto = desplegarTodo || (abiertoManual ?? (nivel < 2 || ruta.includes(nodo._id)));
  const elegido = marcados ? marcados.has(nodo._id) : seleccion === nodo._id;
  // Al elegir varios, una planta no se marca: se abre o, si está vacía, se le agrega el primer equipo.
  const soloAbre = marcados && nodo.tipo === "planta";
  const vacia = soloAbre && nodo.hijos.length === 0;
  const agregable = onAgregar && nodo.activo && HIJOS_PERMITIDOS[nodo.tipo].length > 0;
  const bloqueado = !soloAbre && deshabilitado?.(nodo);
  const pulsar = () => {
    if (!soloAbre) onElegir(nodo);
    else if (!vacia) setAbiertoManual(!abierto);
    else if (agregable) onAgregar(nodo);
  };

  return (
    <li>
      <div className={`flex items-center rounded-lg ${elegido ? "fila-elegida" : "hover:bg-gray-50"}`} style={{ paddingLeft: nivel * 16 }}>
        {nodo.hijos.length > 0 ? (
          <button type="button" onClick={() => setAbiertoManual(!abierto)} aria-expanded={abierto}
            aria-label={`${abierto ? "Cerrar" : "Abrir"} ${nodo.nombre}`} className="w-7 h-9 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-700">
            <svg className={`w-3 h-3 transition-transform ${abierto ? "rotate-90" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        ) : <span className="w-7 shrink-0" />}
        <button type="button" onClick={pulsar} disabled={bloqueado}
          {...(soloAbre ? {} : marcados ? { role: "checkbox", "aria-checked": elegido } : { "aria-current": elegido || undefined })}
          className={`flex-1 min-w-0 min-h-9 py-1 pr-2 flex items-center gap-2 text-left text-sm disabled:opacity-40 ${
            elegido ? "text-blue-700 font-semibold" : "text-gray-700"
          }`}>
          {marcados && !soloAbre && !bloqueado && <input type="checkbox" checked={elegido} readOnly tabIndex={-1} aria-hidden="true" className="pointer-events-none shrink-0" />}
          <IconoActivo tipo={nodo.tipo} />
          <span className={`min-w-0 ${nodo.activo ? "" : "line-through text-gray-400"}`}>{nodo.nombre}{vacia && <span className="text-gray-500">, sin equipos</span>}</span>
          {nodo.codigo && <span className={`ml-auto pl-2 text-[11px] font-mono shrink-0 ${elegido ? "text-blue-500" : "text-gray-400"}`}>{nodo.codigo}</span>}
        </button>
        {agregable && (
          <button type="button" onClick={() => onAgregar(nodo)} aria-label={`Agregar equipo en ${nodo.nombre}`} title={`Agregar equipo en ${nodo.nombre}`}
            className="shrink-0 min-h-9 px-2 text-sm font-medium text-blue-700 hover:underline">+ Agregar</button>
        )}
      </div>
      {abierto && nodo.hijos.length > 0 && (
        <ul>
          {nodo.hijos.map((h) => (
            <Nodo key={h._id} nodo={h} nivel={nivel + 1} seleccion={seleccion} marcados={marcados} onElegir={onElegir} onAgregar={onAgregar}
              deshabilitado={deshabilitado} desplegarTodo={desplegarTodo} ruta={ruta} />
          ))}
        </ul>
      )}
    </li>
  );
}

// Con `marcados` (Set de ids) se eligen varios; sin él, uno (`seleccion`). `onAgregar(nodo)`: crear algo dentro de ese nodo.
export default function ArbolActivos({ arbol, seleccion, marcados, onElegir, onAgregar, deshabilitado, desplegarTodo = false, ruta = [] }) {
  return (
    <ul>
      {arbol.map((n) => (
        <Nodo key={n._id} nodo={n} nivel={0} seleccion={seleccion} marcados={marcados} onElegir={onElegir} onAgregar={onAgregar}
          deshabilitado={deshabilitado} desplegarTodo={desplegarTodo} ruta={ruta} />
      ))}
    </ul>
  );
}
