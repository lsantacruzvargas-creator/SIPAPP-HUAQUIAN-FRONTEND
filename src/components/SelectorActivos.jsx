import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { TIPOS, HIJOS_PERMITIDOS, armarArbol, caminoDe, filtrarArbol, nombreEmpresa, puedeEditarActivos } from "../utils/activos";
import { api } from "../utils/mantenimiento";
import { getUsuario } from "../utils/fetchAuth";
import { useDescartar } from "../utils/useDescartar";
import ArbolActivos from "./ArbolActivos";
import ErrorCarga from "./ErrorCarga";
import ModalActivo from "./ModalActivo";

// Elige uno o varios equipos del árbol de una empresa; el que falta se crea aquí mismo.
// Devuelve los nodos marcados. `planta`: nombre de la planta del documento, para abrirla de entrada.
// `uno`: solo se marca un equipo. `inicial`: datos ya conocidos del que se cree aquí.
export default function SelectorActivos({ empresa, planta, elegidos = [], uno = false, inicial, onClose, onListo }) {
  const [activos, setActivos] = useState(null);
  const [marcados, setMarcados] = useState(() => new Set(elegidos));
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState("");
  const [creando, setCreando] = useState(false); // el árbol elige dónde va el equipo nuevo
  const [lugar, setLugar] = useState(null);
  const [claseNueva, setClaseNueva] = useState("");
  const [ruta, setRuta] = useState([]);

  const cargar = useCallback(() =>
    api(`/activos?empresa=${empresa._id}`).then((d) => { setActivos(d); setError(""); }).catch((e) => setError(e.message)), [empresa._id]);
  useEffect(() => { cargar(); }, [cargar]);
  const { cerrar, dialogo, ventana } = useDescartar(marcados.size !== elegidos.length || elegidos.some((id) => !marcados.has(id)), onClose);
  const plantas = useMemo(() => empresa.plantas || [], [empresa]);
  const arbol = useMemo(() => filtrarArbol(armarArbol(plantas, activos || []), busqueda), [plantas, activos, busqueda]);
  const plantaDoc = plantas.find((p) => p.nombre === planta)?._id || (plantas.length === 1 ? plantas[0]._id : null);
  const alternar = (n) => setMarcados((prev) => {
    const s = new Set(uno && !prev.has(n._id) ? [] : prev);
    if (!s.delete(n._id)) s.add(n._id);
    return s;
  });
  // `ruta`: lo que contiene a cada uno, escrito igual que en /vinculos del servidor.
  const listo = () => onListo(activos.filter((a) => marcados.has(a._id))
    .map((a) => ({ ...a, ruta: caminoDe(a, activos, plantas).slice(1).map((n) => n.nombre).join(" › ") })));
  const salirDeCrear = () => { setCreando(false); setLugar(null); };
  const creado = (activo) => {
    const lista = [...activos, activo];
    setActivos(lista);
    setMarcados((prev) => new Set(uno ? (activo.tipo === "nave" ? prev : [activo._id]) : [...prev, activo._id]));
    setRuta(caminoDe(activo, lista, plantas).map((n) => n._id));
    setBusqueda("");
    setClaseNueva("");
    salirDeCrear();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" ref={ventana} role="dialog" aria-modal="true" aria-label="Elegir equipos"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col h-[80vh]">
        <div className="px-6 py-4 border-b border-gray-100 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold text-gray-800">{creando ? "¿Dónde va el equipo nuevo?" : `Elegir ${uno ? "el equipo" : "equipos"} de ${nombreEmpresa(empresa)}`}</h3>
            {!creando && activos && plantas.length > 0 && puedeEditarActivos(getUsuario()?.rol) && (
              <button type="button" onClick={() => setCreando(true)} className="text-sm text-blue-600 hover:underline shrink-0">+ Crear equipo</button>
            )}
          </div>
          <input autoFocus value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar equipo" placeholder="Buscar por nombre, código, TAG o serie" className="input-field" />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {error && <ErrorCarga mensaje={error} onReintentar={cargar} />}
          {!activos && !error && <p className="text-sm text-gray-500 p-3">Cargando…</p>}
          {activos && plantas.length === 0 && <p className="text-sm text-gray-500 p-3">Esta empresa no tiene plantas. Agrégalas en Empresas para registrar sus equipos.</p>}
          {activos?.length === 0 && plantas.length > 0 && !creando && <p className="text-sm text-gray-500 p-3">Esta empresa todavía no tiene equipos registrados.</p>}
          {activos && arbol.length === 0 && busqueda && <p className="text-sm text-gray-500 p-3">Nada coincide con la búsqueda.</p>}
          {activos && (activos.length > 0 || creando) && (creando ? (
            <ArbolActivos key="lugar" arbol={arbol} seleccion={lugar?._id} onElegir={setLugar} desplegarTodo={!!busqueda.trim()} ruta={[plantaDoc]}
              deshabilitado={(n) => !n.activo || !HIJOS_PERMITIDOS[n.tipo].length} />
          ) : (
            <ArbolActivos key={ruta.join()} arbol={arbol} marcados={marcados} onElegir={alternar} desplegarTodo={!!busqueda.trim()} ruta={ruta.length ? ruta : [plantaDoc]}
              deshabilitado={(n) => n.tipo === "planta" || (uno && n.tipo === "nave") || (!n.activo && !marcados.has(n._id))} />
          ))}
        </div>
        {creando ? (
          <div className="px-6 py-4 border-t border-gray-100 flex flex-wrap items-center gap-3">
            {lugar ? HIJOS_PERMITIDOS[lugar.tipo].map((t) => (
              <button key={t} type="button" onClick={() => setClaseNueva(t)} className="btn-primary">+ {TIPOS[t].nombre}</button>
            )) : <span className="text-sm text-gray-600">Elige la planta, nave o máquina.</span>}
            <button type="button" onClick={salirDeCrear} className="btn-secondary ml-auto">Volver</button>
          </div>
        ) : (
          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <span className="text-sm text-gray-600 mr-auto">{marcados.size === 1 ? "1 elegido" : `${marcados.size} elegidos`}</span>
            <button type="button" onClick={cerrar} className="btn-secondary">Cancelar</button>
            <button type="button" disabled={!activos || (uno && !marcados.size)} onClick={listo} className="btn-primary">Listo</button>
          </div>
        )}
      </div>
      {dialogo}
      {claseNueva && createPortal(
        <ModalActivo tipo={claseNueva} lugar={lugar} empresaId={empresa._id} inicial={claseNueva === "nave" ? undefined : inicial} onClose={() => setClaseNueva("")} onGuardado={creado} />, document.body
      )}
    </div>
  );
}
