import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import ErrorCarga from "../components/ErrorCarga";
import ListaEquipos from "../components/ListaEquipos";
import ArchivosProyecto from "../components/proyectos/ArchivosProyecto";
import BitacoraProyecto from "../components/proyectos/BitacoraProyecto";
import CambiosEquipo from "../components/proyectos/CambiosEquipo";
import DatosProyecto from "../components/proyectos/DatosProyecto";
import EtapaProyecto from "../components/proyectos/EtapaProyecto";
import PruebasProyecto from "../components/proyectos/PruebasProyecto";
import ModalMotivo from "../components/proyectos/ModalMotivo";
import ServiciosProyecto from "../components/proyectos/ServiciosProyecto";
import RecorridoEtapas from "../components/proyectos/RecorridoEtapas";
import { nombreEmpresa } from "../utils/activos";
import { avisar } from "../utils/avisar";
import { api, fechaYMD } from "../utils/mantenimiento";
import { ESTADO_UNO, etapaDe, TIPOS } from "../utils/proyectos";

const TABS = { etapa: "Etapa", servicios: "Servicios", pruebas: "Pruebas e informe", equipos: "Equipos", archivos: "Archivos", datos: "Datos", bitacora: "Bitácora" };
const CHIP = { activo: "bg-green-50 text-green-700", pausado: "bg-amber-50 text-amber-700", terminado: "bg-blue-50 text-blue-700", cancelado: "bg-gray-100 text-gray-600" };
const ACCIONES = {
  pausar: { boton: "Pausar", estado: "pausado", titulo: "Pausar el proyecto", detalle: "Nadie podrá modificarlo hasta que se reanude. Las notas siguen abiertas.", hecho: "Proyecto pausado." },
  cancelar: { boton: "Cancelar proyecto", estado: "cancelado", titulo: "Cancelar el proyecto", detalle: "Queda guardado en Cancelados. Sus cotizaciones y OT no se anulan: en Servicios se ve cuáles son, para decidir qué hacer con cada una.", hecho: "Proyecto cancelado." },
  reabrir: { boton: "Reabrir", estado: "activo", titulo: "Reabrir el proyecto", detalle: "Vuelve a Activos, en la misma etapa en que quedó.", hecho: "Proyecto reabierto." },
};

function Cabecera({ proyecto, volver, cambiar }) {
  const [accion, setAccion] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const { puede } = proyecto;
  const reanudar = async () => {
    setOcupado(true);
    try {
      await cambiar("/estado", "POST", { estado: "activo" });
      avisar("Proyecto reanudado.");
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setOcupado(false);
  };
  const boton = (k) => <button key={k} type="button" onClick={() => setAccion(k)} className="btn-secondary">{ACCIONES[k].boton}</button>;
  const atrasado = proyecto.resumen.atrasado;
  return (
    <header className="space-y-3">
      <Link to={`/proyectos${volver}`} className="text-sm text-blue-600 hover:underline">← Volver a Proyectos</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-gray-800 break-words">{proyecto.codigo}, {proyecto.titulo}</h1>
          <p className="text-sm text-gray-600 break-words">{[nombreEmpresa(proyecto.empresa), proyecto.plantaNombre, proyecto.activos.map((a) => a.nombre).join(", ")].filter(Boolean).join(", ")}</p>
          <p className="text-sm text-gray-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${CHIP[proyecto.estado]}`}>{ESTADO_UNO[proyecto.estado]}</span>
            <span>{TIPOS[proyecto.tipo].nombre}</span>
            <span>Responsable: {proyecto.responsable?.nombre || "sin asignar"}</span>
            <span>{proyecto.fechaComprometida ? `Entrega: ${fechaYMD(proyecto.fechaComprometida)}` : "Sin fecha de entrega"}</span>
            {atrasado && <span className="font-semibold text-red-600">Atrasado</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {puede.reanudar && <button type="button" onClick={reanudar} disabled={ocupado} className="btn-primary">{ocupado ? "Guardando…" : "Reanudar"}</button>}
          {["pausar", "reabrir", "cancelar"].filter((k) => puede[k]).map(boton)}
        </div>
      </div>
      {proyecto.estado !== "activo" && (
        <p className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">
          El proyecto está {ESTADO_UNO[proyecto.estado].toLowerCase()}: se puede consultar y anotar en la bitácora{proyecto.puede.anotar && " y en las tareas"}, pero no modificar.
          {proyecto.motivoEstado && ` Motivo: ${proyecto.motivoEstado}`}
        </p>
      )}
      {accion && (
        <ModalMotivo titulo={ACCIONES[accion].titulo} detalle={ACCIONES[accion].detalle} textoGuardar={ACCIONES[accion].boton} onClose={() => setAccion("")}
          onGuardar={async (motivo) => {
            await cambiar("/estado", "POST", { estado: ACCIONES[accion].estado, motivo });
            avisar(ACCIONES[accion].hecho);
            setAccion("");
          }} />
      )}
    </header>
  );
}

function Detalle({ id }) {
  // Pestaña y etapa que se mira van en la dirección; `volver` guarda los filtros de la lista.
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const [proyecto, setProyecto] = useState(null);
  const [error, setError] = useState("");
  const [personas, setPersonas] = useState([]);
  const [guardandoEquipos, setGuardandoEquipos] = useState(false);

  // Los cambios salen de uno en uno: cada respuesta trae el proyecto entero y una vieja no debe pisar a una nueva.
  const cola = useRef(Promise.resolve());
  const enCola = useCallback((hacer) => {
    const turno = cola.current.then(async () => { const d = await hacer(); setProyecto(d); return d; });
    cola.current = turno.catch(() => {});
    return turno;
  }, []);
  const cargar = useCallback(() => enCola(() => api(`/proyectos/${id}`)).then(() => setError("")).catch((e) => setError(e.message)), [enCola, id]);
  const cambiar = useCallback((ruta, method, body, { avisa = true } = {}) => enCola(() => api(`/proyectos/${id}${ruta}`, method, body)).catch((e) => {
    // Otra persona se adelantó, o cambió un permiso: se trae lo último y el mensaje dice qué pasó.
    // El aviso va fijo porque lo que estaba abierto puede desaparecer al traerlo.
    if (avisa && [404, 409].includes(e.estado)) avisar(e.message, { error: true });
    if ([403, 404, 409].includes(e.estado)) cargar();
    throw e;
  }), [enCola, cargar, id]);
  useEffect(() => { cargar(); }, [cargar]);

  const edita = proyecto?.puede.editar;
  useEffect(() => {
    if (edita) api("/proyectos/personas").then(setPersonas).catch((e) => avisar(`No se cargó la lista de personas. ${e.message}`, { error: true }));
  }, [edita]);

  const volver = state?.volver || "";
  if (!proyecto) {
    return (
      <div className="p-4 md:p-6 space-y-4">
        <Link to={`/proyectos${volver}`} className="text-sm text-blue-600 hover:underline">← Volver a Proyectos</Link>
        {error ? <ErrorCarga mensaje={error} onReintentar={cargar} className="" /> : <p className="text-sm text-gray-500">Cargando…</p>}
      </div>
    );
  }

  const tab = TABS[params.get("tab")] ? params.get("tab") : "etapa";
  const vista = etapaDe(params.get("etapa")) ? params.get("etapa") : proyecto.etapaActual;
  const ir = (cambios) => {
    const p = new URLSearchParams(params);
    Object.entries(cambios).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true, state });
  };
  const verEtapa = (clave) => ir({ tab: "", etapa: clave === proyecto.etapaActual ? "" : clave });
  const guardarEquipos = async (activos) => {
    setGuardandoEquipos(true);
    try {
      await cambiar("", "PUT", { versionFicha: proyecto.versionFicha, activos: activos.map((a) => a._id) });
      avisar("Equipos actualizados.");
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setGuardandoEquipos(false);
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <Cabecera proyecto={proyecto} volver={volver} cambiar={cambiar} />
      {error && <ErrorCarga mensaje={`El proyecto puede no estar al día. ${error}`} onReintentar={cargar} className="" />}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-2 md:p-4">
        <RecorridoEtapas etapas={proyecto.etapas} actual={proyecto.etapaActual} terminado={proyecto.estado === "terminado"} vista={vista} onVer={verEtapa} />
      </div>
      <nav aria-label="Secciones del proyecto" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-gray-200">
        {Object.entries(TABS).map(([k, n]) => (
          <button key={k} type="button" onClick={() => ir({ tab: k === "etapa" ? "" : k })} aria-current={k === tab ? "page" : undefined}
            className={`pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${k === tab ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            {n}{k === "equipos" && proyecto.activos.length > 0 && ` ${proyecto.activos.length}`}{k === "archivos" && proyecto.archivos.length > 0 && ` ${proyecto.archivos.length}`}
          </button>
        ))}
      </nav>
      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 md:p-6">
        {tab === "etapa" && <EtapaProyecto key={vista} proyecto={proyecto} clave={vista} personas={personas} cambiar={cambiar} recargar={cargar} onVer={verEtapa} onTab={(t) => ir({ tab: t })} />}
        {tab === "equipos" && (
          <div className="max-w-2xl space-y-3">
            <h2 className="text-lg font-semibold text-gray-800">Dónde se trabaja</h2>
            <p className="text-sm text-gray-600">Los equipos o lugares del árbol de activos donde se trabaja.</p>
            <ListaEquipos equipos={proyecto.activos.map((a) => ({ ...a, empresa: proyecto.empresa._id }))} empresaId={proyecto.empresa._id} planta={proyecto.plantaNombre} soloPlanta guardado
              editable={proyecto.puede.editar && !guardandoEquipos} vacio="Todavía no se eligió ningún equipo." alQuitar="Dejará de estar en este proyecto; sigue en el árbol." onCambio={guardarEquipos} />
            {guardandoEquipos && <p role="status" className="text-sm text-gray-500">Guardando…</p>}
            <CambiosEquipo proyecto={proyecto} cambiar={cambiar} />
          </div>
        )}
        {tab === "servicios" && <ServiciosProyecto proyecto={proyecto} cambiar={cambiar} recargar={cargar} />}
        {tab === "pruebas" && <PruebasProyecto proyecto={proyecto} cambiar={cambiar} recargar={cargar} />}
        {tab === "archivos" && <ArchivosProyecto proyecto={proyecto} etapaInicial={vista} cambiar={cambiar} recargar={cargar} />}
        {tab === "datos" && <DatosProyecto proyecto={proyecto} personas={personas} cambiar={cambiar} />}
        {tab === "bitacora" && <BitacoraProyecto id={id} version={proyecto.updatedAt} />}
      </section>
    </div>
  );
}

// Un proyecto por montaje: pasar de uno a otro no arrastra nada del anterior.
export default function DetalleProyecto() {
  const { id } = useParams();
  return <Detalle key={id} id={id} />;
}
