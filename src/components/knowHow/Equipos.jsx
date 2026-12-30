import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ArbolActivos from "../ArbolActivos";
import { armarCatalogo, caminoHasta, apruebaProcedimientos, cuantos, familiasEnOrden, puedeRepetir } from "../../utils/knowHow";
import { getUsuario } from "../../utils/fetchAuth";
import { useCarga } from "../../utils/useCarga";
import DetalleEquipo from "./DetalleEquipo";
import DetalleModelo from "./DetalleModelo";
import ModalEquipo from "./ModalEquipo";
import EnlazarActivo from "./EnlazarActivo";
import SeguirInforme from "./SeguirInforme";
import VerProcedimiento from "./VerProcedimiento";

export default function Equipos({ catalogo, empresas, ordena, recargar }) {
  // Lo elegido va en la dirección: se puede recargar o volver atrás sin perder el lugar.
  const [params, setParams] = useSearchParams();
  const seleccion = params.get("ver") || "";
  const tab = params.get("tab") || "";
  const [filtros, setFiltros] = useState({ marca: "", familia: "", busqueda: "" });
  const [nuevo, setNuevo] = useState(null); // { modelo }
  const [porUbicar, setPorUbicar] = useState(null);
  const [version, setVersion] = useState(0); // sube al ubicar el recién registrado, para releer su ficha

  const enCurso = useCarga(puedeRepetir(getUsuario()?.rol) ? "/know-how/repeticiones" : null);
  const porAprobar = useCarga(apruebaProcedimientos(getUsuario()?.rol) ? "/know-how/procedimientos/por-aprobar" : null);
  const [revisando, setRevisando] = useState(null); // id del procedimiento que se revisa
  const [siguiendo, setSiguiendo] = useState(null); // id del informe en curso que se retoma
  const releer = () => { enCurso.reintentar(); setVersion((v) => v + 1); recargar(); };

  const entero = useMemo(() => armarCatalogo(catalogo), [catalogo]);
  const visible = useMemo(() => armarCatalogo(catalogo, filtros), [catalogo, filtros]);
  const filtrar = (cambio) => setFiltros((prev) => ({ ...prev, ...cambio }));
  const ver = (id, t) => setParams(id ? { ver: id, ...(t ? { tab: t } : {}) } : {});
  const modelo = catalogo.modelos.find((m) => m._id === seleccion);
  const filtrando = !!(filtros.marca || filtros.familia || filtros.busqueda.trim());
  const vacio = catalogo.modelos.length === 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row">
      <aside className={`md:w-96 shrink-0 bg-white md:border-r border-gray-200 flex-col min-h-0 ${seleccion ? "hidden md:flex" : "flex"}`}>
        <div className="p-4 space-y-3 border-b border-gray-100">
          <input value={filtros.busqueda} onChange={(e) => filtrar({ busqueda: e.target.value })} aria-label="Buscar equipo"
            placeholder="Buscar por marca, modelo, serie o TAG" className="input-field" />
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Marca" value={filtros.marca} onChange={(e) => filtrar({ marca: e.target.value })} className="input-field">
              <option value="">Todas las marcas</option>
              {catalogo.marcas.map((m) => <option key={m._id} value={m._id}>{m.nombre}</option>)}
            </select>
            <select aria-label="Familia" value={filtros.familia} onChange={(e) => filtrar({ familia: e.target.value })} className="input-field">
              <option value="">Todas las familias</option>
              {familiasEnOrden(catalogo.familias).map((f) => <option key={f._id} value={f._id}>{"\u00a0\u00a0".repeat(f.nivel)}{f.nombre}</option>)}
            </select>
          </div>
          <button type="button" onClick={() => setNuevo({ modelo: modelo?._id })} disabled={!catalogo.marcas.length || !catalogo.familias.length} className="btn-primary w-full">+ Registrar equipo</button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {enCurso.datos?.length > 0 && (
            <section className="mb-3 p-3 rounded-lg bg-blue-50 border border-blue-100">
              <h2 className="text-sm font-semibold text-gray-800">Dejaste {cuantos(enCurso.datos.length, "informe", "informes")} en curso</h2>
              <ul className="mt-1 space-y-1">{enCurso.datos.map((i) => (
                <li key={i._id}><button type="button" onClick={() => setSiguiendo(i._id)} className="text-sm text-blue-700 hover:underline text-left break-words">Seguir {i.codigo}, OT {i.orden.numero}: {i.orden.titulo}</button></li>
              ))}</ul>
            </section>
          )}
          {porAprobar.datos?.length > 0 && (
            <section className="mb-3 p-3 rounded-lg bg-amber-50 border border-amber-100">
              <h2 className="text-sm font-semibold text-gray-800">{cuantos(porAprobar.datos.length, "procedimiento", "procedimientos")} por aprobar</h2>
              <ul className="mt-1 space-y-1">{porAprobar.datos.map((p) => (
                <li key={p._id}><button type="button" onClick={() => setRevisando(p._id)} className="text-sm text-blue-700 hover:underline text-left break-words">{p.nombre}, {p.modelo?.nombre || p.familia?.nombre}</button></li>
              ))}</ul>
            </section>
          )}
          {vacio && (
            <p className="text-sm text-gray-600 p-3">
              Todavía no hay modelos. {ordena
                ? <>Agrega marcas y familias en <Link to="/know-how/catalogo" className="text-blue-600 hover:underline">Catálogo</Link> y luego ordena lo ya registrado en <Link to="/know-how/por-clasificar" className="text-blue-600 hover:underline">Por clasificar</Link>.</>
                : "Un responsable tiene que agregar primero las marcas y las familias."}
            </p>
          )}
          {!vacio && visible.length === 0 && (
            <p className="text-sm text-gray-600 p-3">Nada coincide. <button type="button" onClick={() => setFiltros({ marca: "", familia: "", busqueda: "" })} className="text-blue-600 hover:underline">Quitar filtros</button></p>
          )}
          <ArbolActivos arbol={visible} seleccion={seleccion} onElegir={(n) => ver(n._id, n.tipo === "equipo" ? tab : "")} desplegarTodo={filtrando}
            ruta={caminoHasta(entero, seleccion).slice(0, -1)} soloAbre={(n) => ["marca", "familia"].includes(n.tipo)} />
        </div>
      </aside>

      <section className={`flex-1 min-w-0 overflow-y-auto p-4 md:p-6 ${seleccion ? "" : "hidden md:block"}`}>
        <button type="button" onClick={() => ver("")} className="md:hidden text-sm text-blue-600 mb-3">← Volver al árbol</button>
        {!seleccion && <p className="text-sm text-gray-500 text-center mt-24">Elige un equipo para ver qué se le hizo, o un modelo para ver todos los que hay.</p>}
        {modelo && <DetalleModelo key={`${modelo._id}-${version}`} alCambiar={porAprobar.reintentar} modelo={modelo} catalogo={catalogo} ordena={ordena} onVer={ver} onRegistrar={() => setNuevo({ modelo: modelo._id })} />}
        {seleccion && !modelo && (
          <DetalleEquipo key={`${seleccion}-${version}`} id={seleccion} tab={tab || "equipo"} onTab={(t) => setParams({ ver: seleccion, tab: t }, { replace: true })}
            onVer={ver} catalogo={catalogo} empresas={empresas} ordena={ordena} recargar={() => { recargar(); enCurso.reintentar(); porAprobar.reintentar(); }} onSeguir={setSiguiendo} />
        )}
      </section>

      {revisando && <VerProcedimiento id={revisando} catalogo={catalogo} onClose={() => setRevisando(null)} onCambio={() => { porAprobar.reintentar(); setVersion((v) => v + 1); }} />}
      {siguiendo && <SeguirInforme id={siguiendo} onClose={() => { setSiguiendo(null); releer(); }} onListo={() => { setSiguiendo(null); releer(); }} />}
      {nuevo && (
        <ModalEquipo catalogo={catalogo} empresas={empresas} ordena={ordena} modeloInicial={nuevo.modelo} onClose={() => setNuevo(null)} onVer={(id) => { setNuevo(null); ver(id); }}
          onGuardado={(equipo, ubicar) => { setNuevo(null); recargar(); ver(equipo._id); if (ubicar) setPorUbicar(equipo); }} />
      )}
      {porUbicar && (
        <EnlazarActivo equipo={porUbicar} empresas={empresas} onClose={() => setPorUbicar(null)}
          onListo={() => { setPorUbicar(null); setVersion((v) => v + 1); recargar(); }} />
      )}
    </div>
  );
}
