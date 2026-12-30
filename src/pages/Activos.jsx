import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchAuth, getUsuario, mensajeError } from "../utils/fetchAuth";
import { TIPOS, HIJOS_PERMITIDOS, armarArbol, filtrarArbol, filtrarSituacion, SITUACIONES, caminoDe, nombreEmpresa, puedeEditarActivos } from "../utils/activos";
import { avisar } from "../utils/avisar";
import ErrorCarga from "../components/ErrorCarga";
import BuscadorEmpresa from "../components/BuscadorEmpresa";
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
  const tab = params.get("tab") || ""; // se conserva al pasar de un activo a otro

  const [empresas, setEmpresas] = useState([]);
  const [lista, setLista] = useState({ empresa: "", activos: [] });
  const [detalle, setDetalle] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [situacion, setSituacion] = useState("");
  const [modal, setModal] = useState(null); // { tipo: "nuevo" | "editar" | "trasladar" | "importar", ... }
  const [errores, setErrores] = useState({}); // { empresas, arbol, ficha }
  const fallo = useCallback((cual, mensaje = "") => setErrores((prev) => ({ ...prev, [cual]: mensaje })), []);
  const editar = puedeEditarActivos(getUsuario()?.rol);

  const cargarEmpresas = useCallback(() =>
    pedir("/empresas", "No se pudieron cargar las empresas.")
      .then((d) => { setEmpresas(d.sort((a, b) => nombreEmpresa(a).localeCompare(nombreEmpresa(b), "es"))); fallo("empresas"); })
      .catch((e) => fallo("empresas", e.message)), [fallo]);
  useEffect(() => { cargarEmpresas(); }, [cargarEmpresas]);

  const cargarArbol = useCallback((id) =>
    pedir(`/activos?empresa=${id}`, "No se pudo cargar el árbol.")
      .then((activos) => { setLista({ empresa: id, activos }); fallo("arbol"); })
      .catch((e) => fallo("arbol", e.message)), [fallo]);

  useEffect(() => { if (empresaId) cargarArbol(empresaId); }, [empresaId, cargarArbol]);

  const empresa = empresas.find((e) => e._id === empresaId);
  const activos = useMemo(() => (lista.empresa === empresaId ? lista.activos : []), [lista, empresaId]);
  const plantas = useMemo(() => empresa?.plantas || [], [empresa]);
  const arbol = useMemo(() => armarArbol(plantas, activos), [plantas, activos]);
  const visible = useMemo(() => filtrarArbol(filtrarSituacion(arbol, situacion), busqueda), [arbol, busqueda, situacion]);
  const cargando = empresaId && lista.empresa !== empresaId && !errores.arbol;
  const planta = arbol.find((p) => p._id === seleccion);
  const elegido = activos.find((a) => a._id === seleccion);
  const existe = !!elegido;
  const camino = elegido ? caminoDe(elegido, activos, plantas) : [];

  const [intento, setIntento] = useState(0); // sube con Reintentar
  useEffect(() => {
    if (!existe) return undefined;
    let vigente = true; // descarta la respuesta de un nodo que ya no es el elegido
    pedir(`/activos/${seleccion}`, "No se pudo abrir el activo.")
      .then((d) => { if (vigente) { setDetalle(d); fallo("ficha"); } })
      .catch((e) => { if (vigente) fallo("ficha", { de: seleccion, mensaje: e.message }); });
    return () => { vigente = false; };
  }, [seleccion, existe, intento, fallo]);

  const sinFicha = existe && errores.ficha?.de === seleccion && errores.ficha.mensaje;
  const elegir = (nodo) => setParams({ empresa: empresaId, ...(nodo ? { nodo: nodo._id } : {}), ...(tab ? { tab } : {}) });
  const cambiarTab = (t) => setParams({ empresa: empresaId, nodo: seleccion, tab: t }, { replace: true });
  // Lo que devuelve un cambio trae solo los ids de estos dos: se conservan los que ya estaban.
  const conEnlaces = (a) => setDetalle((prev) => (prev?._id === a._id ? { ...a, reemplazaA: prev.reemplazaA, reemplazadoPor: prev.reemplazadoPor } : a));
  const guardado = (activo, mensaje) => { setModal(null); avisar(mensaje || `Se guardó ${activo.nombre}.`); conEnlaces(activo); cargarArbol(empresaId); };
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
          <BuscadorEmpresa empresas={empresas} valor={empresaId} onElegir={(id) => { setBusqueda(""); setSituacion(""); setErrores({}); setParams({ empresa: id }); }} />
          {empresaId && (
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar en el árbol"
              placeholder="Buscar por nombre, código, TAG o serie" className="input-field" />
          )}
          {(situacion || activos.some((a) => a.situacionModelo)) && (
            <select value={situacion} onChange={(e) => setSituacion(e.target.value)} aria-label="Situación del modelo" className="input-field">
              <option value="">Situación del modelo: todas</option>
              {Object.entries(SITUACIONES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {errores.empresas && <ErrorCarga mensaje={errores.empresas} onReintentar={cargarEmpresas} />}
          {errores.arbol && <ErrorCarga mensaje={errores.arbol} onReintentar={() => cargarArbol(empresaId)} />}
          {!empresaId && !errores.empresas && <p className="text-sm text-gray-500 p-3">Elige una empresa para ver sus plantas y equipos.</p>}
          {cargando && <p className="text-sm text-gray-500 p-3">Cargando…</p>}
          {empresa && plantas.length === 0 && (
            <p className="text-sm text-gray-500 p-3">Esta empresa no tiene plantas. Agrégalas en Empresas para armar su árbol.</p>
          )}
          {(busqueda || situacion) && visible.length === 0 && plantas.length > 0 && !cargando && <p className="text-sm text-gray-500 p-3">Nada coincide con {situacion ? "el filtro" : "la búsqueda"}.</p>}
          {!cargando && <ArbolActivos key={empresaId} arbol={visible} seleccion={seleccion} onElegir={elegir} desplegarTodo={!!busqueda.trim() || !!situacion} ruta={camino.map((n) => n._id)} />}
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
          <DetalleActivo key={actual._id} activo={actual} camino={camino} onElegir={elegir} tab={tab} onTab={cambiarTab}
            onCambio={(a) => { conEnlaces(a); if (a.activo !== actual.activo) cargarArbol(empresaId); }}
            onAgregar={(clase, lugar) => setModal({ tipo: "nuevo", clase, lugar })}
            onEditar={() => setModal({ tipo: "editar" })} onTrasladar={() => setModal({ tipo: "trasladar" })}
            onEliminado={(a) => { elegir({ _id: a.padre || a.planta }); cargarArbol(empresaId); }} />
        )}
        {!planta && !actual && sinFicha && <ErrorCarga mensaje={sinFicha} onReintentar={() => setIntento((n) => n + 1)} />}
        {!planta && !actual && !cargando && !sinFicha && (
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
      {modal?.tipo === "trasladar" && actual && <ModalTrasladarActivo activo={actual} arbol={arbol} onClose={() => setModal(null)} onGuardado={(a) => guardado(a, `${a.nombre} se trasladó.`)} />}
      {modal?.tipo === "importar" && empresa && (
        <ModalImportarActivos empresa={empresa} onClose={() => setModal(null)} onImportado={(n) => { setModal(null); avisar(n === 1 ? "Se importó 1 activo." : `Se importaron ${n} activos.`); cargarArbol(empresaId); }} />
      )}
    </div>
  );
}
