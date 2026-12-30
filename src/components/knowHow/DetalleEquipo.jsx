import { useState } from "react";
import { Link } from "react-router-dom";
import { abrirODescargar } from "../../utils/archivos";
import { nombreEmpresa } from "../../utils/activos";
import { avisar } from "../../utils/avisar";
import { getUsuario } from "../../utils/fetchAuth";
import { abreOT, cuantos, nombreEquipo, puedeRepetir } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useCarga } from "../../utils/useCarga";
import ConfirmacionAccion from "../ConfirmacionAccion";
import ErrorCarga from "../ErrorCarga";
import BotonEliminar from "../mantenimiento/BotonEliminar";
import EnlazarActivo from "./EnlazarActivo";
import Historial from "./Historial";
import ModalAntecedente from "./ModalAntecedente";
import ModalDatosEquipo from "./ModalDatosEquipo";
import ModalRepetir from "./ModalRepetir";
import ModalUnir, { Unidos } from "./ModalUnir";
import ModalProcedimiento from "./ModalProcedimiento";
import PanelRepetir from "./PanelRepetir";
import Procedimientos from "./Procedimientos";
import VerInforme from "./VerInforme";

const Dato = ({ label, children }) => <div><dt className="text-xs text-gray-500">{label}</dt><dd className="text-sm text-gray-800 break-words">{children}</dd></div>;
const enlace = "text-sm text-blue-600 hover:underline";

function MismoModelo({ grupos, onVer, onVerInforme, onRepetir, onSeguir }) {
  const conAlgo = grupos.filter((g) => g.informes.length || g.antecedentes.length);
  const [abiertos, setAbiertos] = useState(() => new Set(conAlgo.slice(0, 3).map((g) => g._id)));
  const alternar = (id) => setAbiertos((prev) => { const s = new Set(prev); if (!s.delete(id)) s.add(id); return s; });
  if (!grupos.length) return <p className="text-sm text-gray-600">No hay otros equipos registrados de este modelo.</p>;
  return (
    <div className="space-y-4">
      {conAlgo.length === 0 && <p className="text-sm text-gray-600">Hay {cuantos(grupos.length, "equipo más", "equipos más")} de este modelo, pero todavía sin trabajos.</p>}
      {conAlgo.map((g) => (
        <section key={g._id} className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <button type="button" onClick={() => alternar(g._id)} aria-expanded={abiertos.has(g._id)} className="text-sm font-semibold text-gray-800 text-left">
              <span aria-hidden="true" className={`inline-block mr-1.5 transition-transform ${abiertos.has(g._id) ? "rotate-90" : ""}`}>›</span>{nombreEquipo(g)}
            </button>
            <span className="text-xs text-gray-500">{[nombreEmpresa(g.empresa), cuantos(g.informes.length + g.antecedentes.length, "trabajo", "trabajos")].filter(Boolean).join(" · ")}</span>
            <button type="button" onClick={() => onVer(g._id)} className={enlace}>Ver equipo</button>
          </div>
          {abiertos.has(g._id) && <Historial informes={g.informes} antecedentes={g.antecedentes} onVer={(i) => onVerInforme(i, g)} onRepetir={onRepetir} onSeguir={onSeguir} />}
        </section>
      ))}
    </div>
  );
}

function Datos({ equipo, catalogo, empresas, ordena, alCambiar, onVer, recargar }) {
  const [modal, setModal] = useState("");
  const [quitando, setQuitando] = useState(null); // { mensaje, ruta, listo }
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const rol = getUsuario()?.rol;
  const { activo } = equipo;
  const quitar = async () => {
    setOcupado(true);
    setError("");
    try {
      await api(quitando.ruta, "DELETE");
      avisar(quitando.listo);
      setQuitando(null);
      alCambiar();
    } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const pedirQuitar = (datos) => { setError(""); setQuitando(datos); };
  const otros = catalogo.equipos.filter((e) => e.modelo === equipo.modelo._id && e._id !== equipo._id).map((e) => ({ _id: e._id, nombre: [nombreEquipo(e), nombreEmpresa(e.empresa)].filter(Boolean).join(", ") }));
  const manuales = [...equipo.modelo.archivos.map((a) => ({ ...a, de: "del modelo" })), ...(activo?.archivos || []).map((a) => ({ ...a, de: "de la ficha del activo" }))];

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
        <dl className="grid sm:grid-cols-2 gap-4">
          <Dato label="Marca y modelo">{equipo.marca.nombre} {equipo.modelo.nombre}</Dato>
          <Dato label="Serie">{equipo.serie || "Sin placa legible"}</Dato>
          <Dato label="Cliente">{nombreEmpresa(equipo.empresa) || "Sin registrar"}</Dato>
          <Dato label="Código en Know-How">{equipo.codigo}{equipo.registradoPor && `, lo registró ${equipo.registradoPor}`}</Dato>
          {equipo.observaciones && <Dato label="Observaciones"><span className="whitespace-pre-line">{equipo.observaciones}</span></Dato>}
        </dl>
        {ordena && (
          <div className="flex flex-wrap gap-4">
            <button type="button" onClick={() => setModal("editar")} className={enlace}>Editar datos</button>
            {otros.length > 0 && <button type="button" onClick={() => setModal("unir")} className={enlace}>Es el mismo que otro: unir</button>}
            <BotonEliminar que={`el equipo ${equipo.codigo}`} ruta={`/know-how/equipos/${equipo._id}`} onListo={() => { recargar(); onVer(equipo.modelo._id); }} />
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-800">En el árbol de activos</h3>
        {activo ? (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <Link to={`/activos?empresa=${equipo.empresa?._id}&nodo=${activo._id}`} className={enlace}>{activo.nombre} ({activo.codigo})</Link>
            <span className="text-xs text-gray-500">{activo.ruta.join(" › ")}{!activo.enServicio && ", dado de baja"}</span>
            {ordena && <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => pedirQuitar({
              mensaje: `¿Quitar el enlace con ${activo.nombre}? Sus informes dejarán de verse aquí. No se borra nada.`, ruta: `/know-how/equipos/${equipo._id}/activo`, listo: "Se quitó el enlace." })}>Quitar enlace</button>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-gray-600">{equipo.porUbicar ? "Falta ubicarlo." : "No está ubicado."} {ordena ? "" : "Lo hace un responsable."}</p>
            {ordena && <button type="button" onClick={() => setModal("activo")} className="btn-secondary">Ubicar en el árbol</button>}
          </div>
        )}
      </section>

      {equipo.ordenes.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-800">OT enlazadas a este equipo</h3>
          <ul className="space-y-1">
            {equipo.ordenes.map((o) => (
              <li key={o._id} className="text-sm text-gray-700 break-words">
                {abreOT(rol) ? <Link to={`/ordenes-trabajo?ot=${o._id}`} className="text-blue-600 hover:underline">OT {o.numero}</Link> : `OT ${o.numero}`} {o.titulo}
                {ordena && <button type="button" aria-label={`Quitar la OT ${o.numero}`} className="ml-3 text-red-600 hover:underline" onClick={() => pedirQuitar({
                  mensaje: `¿Quitar la OT ${o.numero} de este equipo? Sus informes dejarán de verse aquí. La OT no se borra.`, ruta: `/know-how/equipos/${equipo._id}/ordenes/${o._id}`, listo: `Se quitó la OT ${o.numero}.` })}>Quitar</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-800">Manuales</h3>
        {manuales.length === 0 && <p className="text-sm text-gray-500">No hay manuales cargados.</p>}
        <ul className="space-y-1">{manuales.map((a) => (
          <li key={a._id} className="text-sm"><button type="button" onClick={() => abrirODescargar(a)} className="text-blue-600 hover:underline text-left break-all">{a.nombre}</button> <span className="text-xs text-gray-500">{a.de}</span></li>
        ))}</ul>
      </section>
      {equipo.unidos.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-800">Registros unidos a este</h3>
          <Unidos que="equipos" ordena={ordena} onListo={alCambiar} unidos={equipo.unidos.map((u) => ({ _id: u._id, nombre: `${u.codigo}${u.serie ? `, serie ${u.serie}` : ""}` }))} />
        </section>
      )}

      {modal === "editar" && <ModalDatosEquipo equipo={equipo} catalogo={catalogo} empresas={empresas} onClose={() => setModal("")} onGuardado={() => { setModal(""); alCambiar(); }} />}
      {modal === "activo" && (
        <EnlazarActivo equipo={{ ...equipo, marca: equipo.marca.nombre, modelo: equipo.modelo.nombre }} empresas={empresas} onClose={() => setModal("")} onListo={() => { setModal(""); alCambiar(); }} />
      )}
      {modal === "unir" && <ModalUnir que="equipos" repetido={{ _id: equipo._id, nombre: nombreEquipo(equipo) }} opciones={otros} onClose={() => setModal("")} onListo={(en) => { recargar(); onVer(en); }} />}
      {quitando && <ConfirmacionAccion mensaje={quitando.mensaje} textoConfirmar="Quitar" procesando={ocupado} error={error} onCancelar={() => setQuitando(null)} onConfirmar={quitar} />}
    </div>
  );
}

const TABS = { equipo: "Este equipo", mismo: "Mismo modelo", procedimientos: "Procedimientos", datos: "Datos" };

export default function DetalleEquipo({ id, tab: pedida, onTab, onVer, catalogo, empresas, ordena, recargar, onSeguir }) {
  const ficha = useCarga(`/know-how/equipos/${id}`);
  const historial = useCarga(`/know-how/equipos/${id}/historial`);
  const [informe, setInforme] = useState(null); // { item, equipo }
  const [agregando, setAgregando] = useState(false);
  const [repitiendo, setRepitiendo] = useState(null); // { guia } o { plantilla }
  const [proponiendo, setProponiendo] = useState(null); // el informe del que sale la plantilla
  const [llenando, setLlenando] = useState(null); // { orden, equipo, guia }
  const repite = puedeRepetir(getUsuario()?.rol);
  const tab = TABS[pedida] ? pedida : "equipo";
  const conHistorial = ["equipo", "mismo"].includes(tab);
  const equipo = ficha.datos;
  const h = historial.datos;
  if (ficha.error) return <ErrorCarga mensaje={ficha.error} onReintentar={ficha.reintentar} />;
  if (!equipo) return <p className="text-sm text-gray-500">Cargando…</p>;
  const alCambiar = () => { ficha.reintentar(); historial.reintentar(); recargar(); };
  const acciones = repite ? { onRepetir: (item) => { setInforme(null); setRepitiendo({ guia: item }); }, onSeguir: (item) => onSeguir(item._id) } : {};
  // Al dejar un informe se muestra el equipo en que se trabajó, que puede no ser este.
  const alDejar = (guardado) => {
    const { equipo: suyo } = llenando;
    setLlenando(null);
    if (guardado && suyo._id !== equipo._id) onVer(suyo._id);
    else alCambiar();
  };
  const numeros = h && { equipo: h.informes.length + h.antecedentes.length, mismo: h.mismoModelo.reduce((n, g) => n + g.informes.length + g.antecedentes.length, 0) };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <p className="text-xs text-gray-500">{[equipo.marca.nombre, ...equipo.familia].join(" › ")}</p>
        <h2 className="text-2xl font-bold text-gray-900 break-words">{equipo.modelo.nombre}</h2>
        <p className="text-sm text-gray-700">{[nombreEquipo(equipo), nombreEmpresa(equipo.empresa)].filter(Boolean).join(" · ")}</p>
      </div>
      <div role="tablist" className="flex gap-6 border-b border-gray-200 overflow-x-auto">
        {Object.entries(TABS).map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => onTab(k)}
            className={`pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${tab === k ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>{n}{numeros?.[k] !== undefined && ` (${numeros[k]})`}</button>
        ))}
      </div>
      {conHistorial && historial.error && <ErrorCarga mensaje={historial.error} onReintentar={historial.reintentar} />}
      {conHistorial && !h && !historial.error && <p className="text-sm text-gray-500">Cargando…</p>}
      {tab === "equipo" && h && (
        <div className="space-y-4">
          {numeros.equipo > 0 && <Historial informes={h.informes} antecedentes={h.antecedentes} ordena={ordena} onCambio={historial.reintentar} {...acciones} onVer={(item) => setInforme({ item, equipo })} />}
          {numeros.equipo === 0 && (
            <p className="text-sm text-gray-600">Todavía no hay trabajos de este equipo.{numeros.mismo > 0 && <> Hay {numeros.mismo} en otros del mismo modelo: <button type="button" onClick={() => onTab("mismo")} className="text-blue-600 hover:underline">verlos</button>.</>}</p>
          )}
          <button type="button" onClick={() => setAgregando(true)} className="btn-secondary">+ Agregar antecedente</button>
        </div>
      )}
      {tab === "mismo" && h && <MismoModelo grupos={h.mismoModelo} onVer={onVer} onVerInforme={(item, g) => setInforme({ item, equipo: g })} {...acciones} />}
      {tab === "procedimientos" && <Procedimientos modelo={equipo.modelo} catalogo={catalogo} onRepetir={repite ? (p) => setRepitiendo({ plantilla: p }) : undefined} alCambiar={recargar} />}
      {tab === "datos" && <Datos equipo={equipo} catalogo={catalogo} empresas={empresas} ordena={ordena} alCambiar={alCambiar} onVer={onVer} recargar={recargar} />}
      {informe && <VerInforme item={informe.item} equipo={nombreEquipo(informe.equipo)} onClose={() => setInforme(null)} onRepetir={acciones.onRepetir} onProponer={repite ? (item) => { setInforme(null); setProponiendo(item); } : undefined} />}
      {proponiendo && <ModalProcedimiento origen={proponiendo} modelo={equipo.modelo} catalogo={catalogo} onClose={() => setProponiendo(null)} onGuardado={() => { setProponiendo(null); onTab("procedimientos"); recargar(); }} />}
      {repitiendo && <ModalRepetir {...repitiendo} equipoInicial={equipo._id} equipos={catalogo.equipos.filter((e) => e.modelo === equipo.modelo._id)} onClose={() => setRepitiendo(null)} onListo={(d) => { setRepitiendo(null); setLlenando(d); }} />}
      {llenando && <PanelRepetir {...llenando} onClose={alDejar} onListo={(r) => alDejar(!!r)} />}
      {agregando && <ModalAntecedente equipoId={equipo._id} onClose={() => setAgregando(false)} onGuardado={() => { setAgregando(false); historial.reintentar(); }} />}
    </div>
  );
}
