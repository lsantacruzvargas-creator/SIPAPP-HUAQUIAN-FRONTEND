import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchAuth, getUsuario, mensajeError } from "../utils/fetchAuth";
import { TIPOS, HIJOS_PERMITIDOS, armarArbol, filtrarArbol, caminoDe, nombreEmpresa, puedeEditarActivos } from "../utils/activos";
import ArbolActivos from "../components/ArbolActivos";
import DetalleActivo from "../components/DetalleActivo";
import ModalActivo from "../components/ModalActivo";
import ModalTrasladarActivo from "../components/ModalTrasladarActivo";
import ModalImportarActivos from "../components/ModalImportarActivos";

const pedir = async (ruta, porDefecto) => {
  const res = await fetchAuth(ruta);
  if (!res.ok) throw new Error(await mensajeError(res, porDefecto));
  return res.json();
};

export default function Activos() {
  // Empresa y nodo van en la dirección: se puede recargar o volver atrás sin perder el lugar.
  const [params, setParams] = useSearchParams();
  const empresaId = params.get("empresa") || "";
  const seleccion = params.get("nodo") || "";

  const [empresas, setEmpresas] = useState([]);
  const [lista, setLista] = useState({ empresa: "", activos: [] });
  const [detalle, setDetalle] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [modal, setModal] = useState(null); // { tipo: "nuevo" | "editar" | "trasladar" | "importar", ... }
  const [error, setError] = useState("");
  const editar = puedeEditarActivos(getUsuario()?.rol);

  useEffect(() => {
    pedir("/empresas", "No se pudieron cargar las empresas.")
      .then((d) => setEmpresas(d.sort((a, b) => nombreEmpresa(a).localeCompare(nombreEmpresa(b), "es"))))
      .catch((e) => setError(e.message));
  }, []);

  const cargarArbol = useCallback((id) =>
    pedir(`/activos?empresa=${id}`, "No se pudo cargar el árbol.")
      .then((activos) => { setLista({ empresa: id, activos }); setError(""); })
      .catch((e) => setError(e.message)), []);

  useEffect(() => { if (empresaId) cargarArbol(empresaId); }, [empresaId, cargarArbol]);

  const empresa = empresas.find((e) => e._id === empresaId);
  const activos = useMemo(() => (lista.empresa === empresaId ? lista.activos : []), [lista, empresaId]);
  const plantas = useMemo(() => empresa?.plantas || [], [empresa]);
  const arbol = useMemo(() => armarArbol(plantas, activos), [plantas, activos]);
  const visible = useMemo(() => filtrarArbol(arbol, busqueda), [arbol, busqueda]);
  const cargando = empresaId && lista.empresa !== empresaId && !error;
  const planta = arbol.find((p) => p._id === seleccion);
  const elegido = activos.find((a) => a._id === seleccion);
  const existe = !!elegido;
  const camino = elegido ? caminoDe(elegido, activos, plantas) : [];

  useEffect(() => {
    if (!existe) return undefined;
    let vigente = true; // descarta la respuesta de un nodo que ya no es el elegido
    pedir(`/activos/${seleccion}`, "No se pudo abrir el activo.")
      .then((d) => { if (vigente) setDetalle(d); })
      .catch((e) => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [seleccion, existe]);

  const elegir = (nodo) => setParams({ empresa: empresaId, ...(nodo ? { nodo: nodo._id } : {}) });
  const guardado = (activo) => { setModal(null); setDetalle(activo); cargarArbol(empresaId); };
  const actual = detalle?._id === seleccion ? detalle : null;

  return (
    <div className="md:h-screen flex flex-col md:flex-row">
      <aside className={`md:w-96 shrink-0 bg-white md:border-r border-gray-200 flex-col ${seleccion ? "hidden md:flex" : "flex"}`}>
        <div className="p-4 space-y-3 border-b border-gray-100">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-gray-800">Activos</h2>
            {editar && plantas.length > 0 && (
              <button type="button" onClick={() => setModal({ tipo: "importar" })} className="text-sm text-blue-600 hover:underline">Importar Excel</button>
            )}
          </div>
          <label className="block"><span className="text-xs text-gray-500 block mb-1">Empresa</span>
            <select value={empresaId} onChange={(e) => { setBusqueda(""); setError(""); setParams(e.target.value ? { empresa: e.target.value } : {}); }} className="input-field">
              <option value="">Elige una empresa</option>
              {empresas.map((e) => <option key={e._id} value={e._id}>{nombreEmpresa(e)}</option>)}
            </select>
          </label>
          {empresaId && (
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar en el árbol"
              placeholder="Buscar por nombre, código, TAG o serie" className="input-field" />
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {error && <p role="alert" className="text-sm text-red-600 p-3">{error}</p>}
          {!empresaId && !error && <p className="text-sm text-gray-500 p-3">Elige una empresa para ver sus plantas y equipos.</p>}
          {cargando && <p className="text-sm text-gray-500 p-3">Cargando…</p>}
          {empresa && plantas.length === 0 && (
            <p className="text-sm text-gray-500 p-3">Esta empresa no tiene plantas. Agrégalas en Empresas para armar su árbol.</p>
          )}
          {busqueda && visible.length === 0 && plantas.length > 0 && <p className="text-sm text-gray-500 p-3">Nada coincide con la búsqueda.</p>}
          {!cargando && <ArbolActivos key={empresaId} arbol={visible} seleccion={seleccion} onElegir={elegir} desplegarTodo={!!busqueda.trim()} ruta={camino.map((n) => n._id)} />}
        </div>
      </aside>

      <section className={`flex-1 min-w-0 overflow-y-auto p-4 md:p-6 ${seleccion ? "" : "hidden md:block"}`}>
        <button type="button" onClick={() => elegir(null)} className="md:hidden text-sm text-blue-600 mb-3">← Volver al árbol</button>
        {planta && (
          <div className="max-w-4xl space-y-4">
            <div>
              <p className="text-xs text-gray-500">{nombreEmpresa(empresa)}</p>
              <h1 className="text-2xl font-bold text-gray-900">{planta.nombre}</h1>
            </div>
            <p className="text-sm text-gray-600">
              {planta.hijos.length === 0 ? "Todavía no tiene activos. Empieza por una nave o una máquina." : `${activos.filter((a) => a.planta === planta._id).length} activos registrados.`}
            </p>
            {editar && (
              <div className="flex gap-2">
                {HIJOS_PERMITIDOS.planta.map((t) => (
                  <button key={t} type="button" onClick={() => setModal({ tipo: "nuevo", clase: t, lugar: planta })}
                    className="text-sm bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 font-medium transition">+ {TIPOS[t].nombre}</button>
                ))}
              </div>
            )}
          </div>
        )}
        {!planta && actual && (
          <DetalleActivo key={actual._id} activo={actual} camino={camino} onElegir={elegir}
            onCambio={(a) => { setDetalle(a); if (a.activo !== actual.activo) cargarArbol(empresaId); }}
            onAgregar={(clase, lugar) => setModal({ tipo: "nuevo", clase, lugar })}
            onEditar={() => setModal({ tipo: "editar" })} onTrasladar={() => setModal({ tipo: "trasladar" })}
            onEliminado={(a) => { elegir({ _id: a.padre || a.planta }); cargarArbol(empresaId); }} />
        )}
        {!planta && !actual && !cargando && (
          <p className="text-sm text-gray-500 text-center mt-24">
            {seleccion && existe ? "Cargando…" : seleccion && activos.length > 0 ? "Este activo ya no existe." : "Elige un elemento del árbol para ver su ficha."}
          </p>
        )}
      </section>

      {modal?.tipo === "nuevo" && (
        <ModalActivo tipo={modal.clase} lugar={modal.lugar} empresaId={empresaId} onClose={() => setModal(null)}
          onGuardado={(a) => { guardado(a); elegir(a); }} />
      )}
      {modal?.tipo === "editar" && actual && <ModalActivo activo={actual} onClose={() => setModal(null)} onGuardado={guardado} />}
      {modal?.tipo === "trasladar" && actual && <ModalTrasladarActivo activo={actual} arbol={arbol} onClose={() => setModal(null)} onGuardado={guardado} />}
      {modal?.tipo === "importar" && empresa && (
        <ModalImportarActivos empresa={empresa} onClose={() => setModal(null)} onImportado={() => { setModal(null); cargarArbol(empresaId); }} />
      )}
    </div>
  );
}
