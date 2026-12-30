import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchAuth, uploadAuth, mensajeError, getUsuario } from "../utils/fetchAuth";
import { formatearFecha, formatearFechaHora, fechaHoyLima, aInputFecha } from "../utils/fecha";
import { abrirODescargar, extension, formatoTamano } from "../utils/archivos";
import {
  TIPOS, HIJOS_PERMITIDOS, CRITICIDAD_CHIP, CLASES_ARCHIVO, CONTADORES, SITUACIONES, valorActual, visibleParaCliente, puedeEditarActivos, puedeEliminarEnActivos,
} from "../utils/activos";
import { avisar } from "../utils/avisar";
import { api, cuandoToca, frecuencia } from "../utils/mantenimiento";
import { ESTADO_UNO, etapaDe, puedeVerProyectos, ROLES_CREAN } from "../utils/proyectos";
import ConfirmacionAccion from "./ConfirmacionAccion";
import ErrorCarga from "./ErrorCarga";
import PromptAccion from "./PromptAccion";
import { money } from "./detalleShared";
import { tipoInformePorValor } from "../utils/informesTecnicos";

const TABS = { historial: "Historial", planes: "Planes", proyectos: "Proyectos", contadores: "Contadores", archivos: "Archivos" };
const NOMBRE_MOVIMIENTO = { traslado: "Traslado", baja: "Baja", alta: "Vuelta al servicio" };
const numero = (v) => Number(v).toLocaleString("en-US");

const ANULADA = ["Anulada", "bg-red-50 text-red-700"];
const ANULADA_INFORME = ["Anulado", ANULADA[1]];
const AZUL = "bg-blue-50 text-blue-700";
const VERDE = "bg-green-50 text-green-700";

// Todo lo que le pasó al activo, como lista de eventos. Una orden aparece una vez, con la fecha del
// hecho más reciente: su cierre o su creación.
function eventosDe(activo, mant) {
  const enOtros = (d) => {
    const otros = d.activos.filter((a) => a._id !== activo._id);
    return otros.length > 0 && !d.activos.some((a) => a._id === activo._id) && `En ${otros.map((a) => a.nombre).join(", ")}`;
  };
  const monto = (d) => [d.total > 0 && `${money(d.total, d.moneda)} en total`, d.compartido > 1 && `compartido entre ${d.compartido} equipos`].filter(Boolean).join(", ");
  const unir = (...partes) => partes.filter(Boolean).map((t) => t[0].toUpperCase() + t.slice(1)).join(". ");
  // Un documento guarda solo el día: si es el de su registro, se ordena por la hora en que se creó.
  const hora = (d) => (d.fecha && aInputFecha(d.fecha) !== aInputFecha(d.createdAt) ? d.fecha : d.createdAt);
  const base = [
    ...activo.movimientos.map((m) => ({
      id: m._id, clase: "movimientos", fecha: m.fecha, titulo: NOMBRE_MOVIMIENTO[m.accion], usuario: m.usuario,
      detalle: unir(m.detalle, m.motivo && `Motivo: ${m.motivo}`),
    })),
    { id: "registro", clase: "movimientos", fecha: activo.createdAt, titulo: "Registro en el sistema" },
  ];
  const documentos = !mant ? [] : [
    ...mant.ordenes.map((o) => {
      const cierre = o.mantenimiento?.cierre;
      return {
        id: o._id, clase: "ordenes", fecha: cierre?.fecha || o.createdAt, enlace: `/ordenes-trabajo?ot=${o._id}`, numero: o.numeroOT || o.codigo, titulo: o.titulo,
        chip: o.anulado ? ANULADA : cierre ? ["Hecho", VERDE] : [o.origen === "preventivo" ? `Preventiva, ${o.estado}` : o.estadoGeneral, AZUL],
        detalle: unir(enOtros(o), cierre?.observacion), usuario: cierre?.usuario,
      };
    }),
    ...mant.cotizaciones.map((c) => ({
      id: c._id, clase: "cotizaciones", fecha: hora(c), enlace: `/cotizaciones?cot=${c._id}`, numero: c.numeroCotizacion || c.codigo, titulo: c.titulo,
      chip: c.anulado ? ANULADA : c.enviado ? ["Enviada", VERDE] : [c.aprobado ? "Aprobada" : "En preparación", AZUL], detalle: unir(monto(c), enOtros(c)),
    })),
    ...mant.ordenesCompra.map((o) => ({
      id: o._id, clase: "ordenesCompra", fecha: hora(o), enlace: `/ordenes-compra?oc=${o._id}`, numero: o.numeroOrden || o.codigo, titulo: o.titulo,
      chip: o.anulado ? ANULADA : null, detalle: unir(monto(o), enOtros(o)),
    })),
    ...mant.informes.map((i) => ({
      id: i._id, clase: "informes", fecha: hora(i), enlace: `/ordenes-trabajo?ot=${i.ordenTrabajo._id}`, numero: i.codigo,
      titulo: tipoInformePorValor(i.tipo)?.label || i.tipo, chip: i.anulado ? ANULADA_INFORME : [i.aprobado ? "Aprobado" : i.enCurso ? "En curso" : "Por aprobar", i.aprobado ? VERDE : AZUL],
      detalle: unir(i.ordenTrabajo.numeroOT && `De la OT ${i.ordenTrabajo.numeroOT}`, enOtros(i)),
    })),
  ];
  return [...documentos, ...base].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
}
const CLASES = { ordenes: "Órdenes de trabajo", cotizaciones: "Cotizaciones", ordenesCompra: "Órdenes de compra", informes: "Informes", movimientos: "Movimientos" };
const CLASE_EVENTO = { ordenes: "Orden de trabajo", cotizaciones: "Cotización", ordenesCompra: "Orden de compra", informes: "Informe" };

function Historial({ activo, mant, fallo }) {
  const [clase, setClase] = useState("");
  const eventos = eventosDe(activo, mant);
  const clases = Object.keys(CLASES).filter((c) => eventos.some((e) => e.clase === c));
  const visibles = eventos.filter((e) => !clase || e.clase === clase);
  return (
    <>
      {clases.length > 1 && (
        <div className="flex flex-wrap gap-2 py-1" role="group" aria-label="Qué mostrar">
          {["", ...clases].map((c) => (
            <button key={c} type="button" aria-pressed={clase === c} onClick={() => setClase(c)}
              className={`text-xs px-2.5 py-1 rounded-full border ${clase === c ? "bg-blue-50 border-blue-300 text-blue-700 font-medium" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
              {c ? `${CLASES[c]} (${eventos.filter((e) => e.clase === c).length})` : "Todo"}
            </button>
          ))}
        </div>
      )}
      <ul className="divide-y divide-gray-100">
        {!mant && !fallo && <li className="py-3 text-sm text-gray-500">Cargando los documentos…</li>}
        {visibles.map((e) => (
          <li key={e.id} className="py-3">
            <p className="text-sm font-medium text-gray-800">
              {e.enlace && <Link to={e.enlace} className="text-blue-700 hover:underline mr-2">{e.numero}</Link>}
              {e.titulo}
              {e.chip && <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-medium ${e.chip[1]}`}>{e.chip[0]}</span>}
            </p>
            {e.detalle && <p className="text-sm text-gray-600">{e.detalle}</p>}
            <p className="text-xs text-gray-500 mt-0.5">{[CLASE_EVENTO[e.clase], e.clase === "movimientos" || e.usuario ? formatearFechaHora(e.fecha, { dateStyle: "short", timeStyle: "short" }) : formatearFecha(e.fecha), e.usuario].filter(Boolean).join(", ")}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function Planes({ activo, planes, puedeAbrir }) {
  if (!planes) return <p className="text-sm text-gray-500 py-3">Cargando…</p>;
  if (!planes.length) return <p className="text-sm text-gray-500 py-3">No está en ningún plan preventivo.</p>;
  return (
    <ul className="divide-y divide-gray-100">
      {planes.map((p) => {
        const otros = p.activos.filter((a) => a._id !== activo._id);
        return (
          <li key={p._id} className="py-3">
            <p className="text-sm font-medium text-gray-800">
              {puedeAbrir ? <Link to={`/mantenimiento/planes?plan=${p._id}`} className="text-blue-700 hover:underline">{p.codigo}</Link> : p.codigo} {p.nombre}
            </p>
            <p className="text-sm text-gray-600">{p.paquetes.map((q) => `${q.nombre ? `${q.nombre}: ` : ""}${frecuencia(q)}`).join(". ")}{otros.length > 0 && `. Para ${otros.map((a) => a.nombre).join(", ")}`}</p>
            <p className="text-xs text-gray-500 mt-0.5">{p.activo ? `Próximo: ${cuandoToca(p.proximo, p.paquetes[0].unidad)}` : "Plan desactivado"}</p>
          </li>
        );
      })}
    </ul>
  );
}

function Proyectos({ activo }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let vigente = true;
    api(`/proyectos/de-activo/${activo._id}`).then((d) => { if (vigente) { setLista(d); setError(""); } }).catch((e) => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [activo._id, intento]);
  if (error) return <ErrorCarga mensaje={error} onReintentar={() => setIntento((n) => n + 1)} />;
  if (!lista) return <p className="text-sm text-gray-500 py-3">Cargando…</p>;
  if (!lista.length) return <p className="text-sm text-gray-500 py-3">No está en ningún proyecto, ni lo que contiene.</p>;
  return (
    <ul className="divide-y divide-gray-100">
      {lista.map((p) => (
        <li key={p._id} className="py-3">
          <p className="text-sm font-medium text-gray-800"><Link to={`/proyectos/${p._id}`} className="text-blue-700 hover:underline">{p.codigo}</Link> {p.titulo}</p>
          <p className="text-xs text-gray-500 mt-0.5">{p.estado === "activo" ? `En ${etapaDe(p.etapaActual).nombre}` : ESTADO_UNO[p.estado]}, creado el {formatearFecha(p.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}

function Contadores({ activo, onCambio }) {
  const [tipo, setTipo] = useState(activo.contadores[0]?.tipo || "horas"); // el que ya lleva el equipo
  const [valor, setValor] = useState("");
  const [fecha, setFecha] = useState(fechaHoyLima);
  const [reinicio, setReinicio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const registrar = async (e) => {
    e.preventDefault();
    if (valor === "") return setError("Escribe la lectura.");
    setGuardando(true);
    setError("");
    try {
      // La lectura de hoy va sin fecha para que el servidor ponga la hora: con la medianoche
      // de hoy quedaría antes de otra lectura tomada en la mañana.
      const body = { tipo, valor: Number(valor), reinicio, ...(fecha !== fechaHoyLima() ? { fecha } : {}) };
      const res = await fetchAuth(`/activos/${activo._id}/lecturas`, { method: "POST", body: JSON.stringify(body) });
      if (res.ok) {
        onCambio(await res.json());
        avisar(`Lectura registrada: ${numero(valor)} ${CONTADORES[tipo].toLowerCase()}.`);
        setValor("");
        setReinicio(false);
      } else setError(await mensajeError(res, "No se pudo guardar la lectura."));
    } catch {
      setError("Error de conexión con el servidor.");
    }
    setGuardando(false);
  };

  const contador = activo.contadores.find((c) => c.tipo === tipo);
  const ultima = contador && valorActual(contador);

  return (
    <div className="space-y-5">
      {activo.contadores.length === 0 && <p className="text-sm text-gray-500">Todavía no tiene lecturas.</p>}
      {activo.contadores.map((c) => {
        const actual = valorActual(c);
        return (
          <div key={c._id}>
            <p className="text-xs text-gray-500">{CONTADORES[c.tipo]}</p>
            <p className="text-2xl font-bold text-gray-800">{numero(actual.valor)}</p>
            <ul className="mt-1 text-xs text-gray-500 space-y-0.5">
              {c.lecturas.slice(-5).reverse().map((l) => (
                <li key={l._id}>{formatearFecha(l.fecha)}: {numero(l.valor)}{l.reinicio ? " (contador reiniciado)" : ""}{l.registradoPor ? `, ${l.registradoPor}` : ""}</li>
              ))}
            </ul>
          </div>
        );
      })}
      {activo.activo && (
        <form onSubmit={registrar} className="border-t border-gray-100 pt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block"><span className="text-xs text-gray-500 block mb-1">Contador</span>
              <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="input-field">
                {Object.entries(CONTADORES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <label className="block"><span className="text-xs text-gray-500 block mb-1">Lectura</span>
              <input type="number" min={0} step="any" value={valor} onChange={(e) => setValor(e.target.value)} onWheel={(e) => e.target.blur()} className="input-field" />
              <span className="text-xs text-gray-500 block mt-1">{ultima ? `Última: ${numero(ultima.valor)}, ${formatearFecha(ultima.fecha)}` : "Será la primera de este contador."}</span>
            </label>
            <label className="block"><span className="text-xs text-gray-500 block mb-1">Fecha</span>
              <input type="date" value={fecha} max={fechaHoyLima()} onChange={(e) => setFecha(e.target.value)} className="input-field" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={reinicio} onChange={(e) => setReinicio(e.target.checked)} />
            Se cambió o se puso a cero el contador
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={guardando} className="btn-primary disabled:opacity-50">{guardando ? "Guardando…" : "Registrar lectura"}</button>
        </form>
      )}
    </div>
  );
}

function Archivos({ activo, puedeSubir, puedeEliminar, onCambio }) {
  const [clase, setClase] = useState("manual");
  const [version, setVersion] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");

  const subir = async (lista) => {
    const archivos = Array.from(lista);
    if (!archivos.length) return;
    setSubiendo(true);
    setError("");
    const fallidos = [];
    for (const archivo of archivos) {
      const fd = new FormData();
      // Los textos van antes que el archivo: multer los lee en orden.
      fd.append("clase", clase);
      fd.append("version", version);
      fd.append("archivo", archivo);
      try {
        const res = await uploadAuth(`/activos/${activo._id}/archivos`, fd);
        if (res.ok) onCambio(await res.json());
        else fallidos.push(`${archivo.name}: ${await mensajeError(res, "error del servidor")}`);
      } catch {
        fallidos.push(`${archivo.name}: error de conexión`);
      }
    }
    setError(fallidos.join(" "));
    const subidos = archivos.length - fallidos.length;
    if (subidos) avisar(subidos === 1 ? "Se subió 1 archivo." : `Se subieron ${subidos} archivos.`);
    setVersion("");
    setSubiendo(false);
  };

  const [cambiando, setCambiando] = useState("");
  const mostrarAlCliente = async (archivo, visibleCliente) => {
    setCambiando(archivo._id);
    setError("");
    try {
      const res = await fetchAuth(`/activos/${activo._id}/archivos/${archivo._id}`, { method: "PATCH", body: JSON.stringify({ visibleCliente }) });
      if (res.ok) { onCambio(await res.json()); avisar(visibleCliente ? `El cliente ya puede ver ${archivo.nombre}.` : `El cliente ya no ve ${archivo.nombre}.`); }
      else setError(await mensajeError(res, "No se pudo cambiar quién ve el archivo."));
    } catch {
      setError("Error de conexión con el servidor.");
    }
    setCambiando("");
  };

  const eliminar = async () => {
    setEliminando(true);
    setError("");
    try {
      const res = await fetchAuth(`/activos/${activo._id}/archivos/${porEliminar._id}`, { method: "DELETE" });
      if (res.ok) { onCambio(await res.json()); avisar(`Se eliminó ${porEliminar.nombre}.`); }
      else setError(await mensajeError(res, "No se pudo eliminar el archivo."));
    } catch {
      setError("Error de conexión con el servidor.");
    }
    setEliminando(false);
    setPorEliminar(null);
  };

  return (
    <div className="space-y-4">
      {activo.archivos.length === 0 && <p className="text-sm text-gray-500">Sin manuales ni planos todavía.</p>}
      <ul className="divide-y divide-gray-100">
        {activo.archivos.map((a) => (
          <li key={a._id} className="py-3 flex items-center gap-3">
            <span className="text-[11px] font-bold uppercase bg-gray-100 text-gray-600 rounded-md px-2 py-1 w-14 text-center truncate shrink-0">{extension(a.nombre) || "—"}</span>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => abrirODescargar(a)} className="text-sm font-medium text-blue-600 hover:underline text-left break-words">{a.nombre}</button>
              <p className="text-xs text-gray-500">
                {[CLASES_ARCHIVO[a.clase], a.version && `versión ${a.version}`, formatoTamano(a.tamano), formatearFecha(a.fecha), a.subidoPor].filter(Boolean).join(" · ")}
              </p>
              {puedeSubir && (
                <label className="mt-1 inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                  <input type="checkbox" checked={visibleParaCliente(a)} disabled={cambiando === a._id} onChange={(e) => mostrarAlCliente(a, e.target.checked)} />
                  Visible para el cliente
                </label>
              )}
            </div>
            {puedeEliminar && <button type="button" onClick={() => setPorEliminar(a)} className="text-xs text-red-600 hover:underline shrink-0">Eliminar</button>}
          </li>
        ))}
      </ul>
      {puedeSubir && (
        <div className="border-t border-gray-100 pt-4 flex flex-wrap items-end gap-3">
          <label className="block"><span className="text-xs text-gray-500 block mb-1">Tipo</span>
            <select value={clase} onChange={(e) => setClase(e.target.value)} className="input-field">
              {Object.entries(CLASES_ARCHIVO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
          <label className="block"><span className="text-xs text-gray-500 block mb-1">Versión (opcional)</span>
            <input value={version} onChange={(e) => setVersion(e.target.value)} className="input-field" />
          </label>
          <label className={`btn-primary ${subiendo ? "opacity-50" : "cursor-pointer"}`}>
            {subiendo ? "Subiendo…" : "Subir archivo"}
            <input type="file" multiple disabled={subiendo} className="hidden" onChange={(e) => { subir(e.target.files); e.target.value = ""; }} />
          </label>
          <p className="text-xs text-gray-500 basis-full">Hasta 50 MB por archivo. Los manuales quedan visibles para el cliente en su portal; lo demás, solo si lo marcas.</p>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {porEliminar && (
        <ConfirmacionAccion mensaje={`¿Eliminar "${porEliminar.nombre}"? No se puede deshacer.`} textoConfirmar="Eliminar"
          procesando={eliminando} onCancelar={() => setPorEliminar(null)} onConfirmar={eliminar} />
      )}
    </div>
  );
}

export default function DetalleActivo({ activo, camino, onElegir, onCambio, onAgregar, onEditar, onTrasladar, onEliminado, tab: pedida, onTab }) {
  const [accion, setAccion] = useState(null); // baja | alta | eliminar
  const [procesando, setProcesando] = useState(false);
  const [sinMant, setSinMant] = useState(""); // por qué no cargaron
  const [intento, setIntento] = useState(0);
  const [mant, setMant] = useState(null); // planes y documentos del activo y de lo que contiene
  const rol = getUsuario()?.rol;
  const editar = puedeEditarActivos(rol);
  const eliminar = puedeEliminarEnActivos(rol);
  const tabs = Object.keys(TABS).filter((t) => (t !== "contadores" || activo.tipo !== "nave") && (t !== "proyectos" || puedeVerProyectos(rol)));
  const tab = tabs.includes(pedida) ? pedida : "historial";
  const lecturas = activo.contadores.reduce((n, c) => n + c.lecturas.length, 0); // una lectura puede crear una OT
  useEffect(() => {
    let vigente = true;
    api(`/activos/${activo._id}/mantenimiento`).then((d) => { if (vigente) { setMant(d); setSinMant(""); } }).catch((e) => { if (vigente) setSinMant(e.message); });
    return () => { vigente = false; };
  }, [activo._id, lecturas, intento]);
  const sinHistorial = mant && !["ordenes", "planes", "cotizaciones", "ordenesCompra"].some((c) => mant[c].length) && !activo.archivos.length && !activo.contadores.length && !activo.movimientos.length;

  const enviar = async (ruta, method, body, listo) => {
    setProcesando(true);
    try {
      const res = await fetchAuth(ruta, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (res.ok) listo(await res.json());
      else avisar(await mensajeError(res, "No se pudo completar."), { error: true });
    } catch {
      avisar("Error de conexión con el servidor.", { error: true });
    }
    setProcesando(false);
    setAccion(null);
  };
  const cambiarEstado = (habilitar, motivo = "") =>
    enviar(`/activos/${activo._id}/estado`, "PATCH", { activo: habilitar, motivo }, (a) => { onCambio(a); avisar(habilitar ? `${a.nombre} volvió al servicio.` : `${a.nombre} quedó dado de baja.`); });

  const ficha = [
    ["Código", activo.codigo], ["TAG", activo.tag], ["Marca", activo.marca], ["Modelo", activo.modelo], ["Situación del modelo", SITUACIONES[activo.situacionModelo]], ["N° de serie", activo.serie],
    ["Potencia", activo.potencia], ["Fabricación", activo.fechaFabricacion && formatearFecha(activo.fechaFabricacion)],
    ["Instalación", activo.fechaInstalacion && formatearFecha(activo.fechaInstalacion)],
  ].filter(([, v]) => v);
  const boton = "text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition";

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <nav aria-label="Ubicación" className="text-xs text-gray-500 flex flex-wrap items-center gap-1 mb-1">
          {camino.map((n) => (
            <span key={n._id} className="flex items-center gap-1">
              <button type="button" onClick={() => onElegir(n)} className="hover:text-blue-600 hover:underline">{n.nombre}</button><span aria-hidden="true">›</span>
            </span>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 mr-1 break-words">{activo.nombre}</h1>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${TIPOS[activo.tipo].chip}`}>{TIPOS[activo.tipo].nombre}</span>
          {activo.criticidad && <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${CRITICIDAD_CHIP[activo.criticidad]}`}>Criticidad {activo.criticidad}</span>}
          {!activo.activo && <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-200 text-gray-700">Dado de baja</span>}
        </div>
      </div>

      {editar && (
        <div className="flex flex-wrap gap-2">
          {activo.activo && HIJOS_PERMITIDOS[activo.tipo].map((t) => (
            <button key={t} type="button" onClick={() => onAgregar(t, activo)}
              className="text-sm bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 font-medium transition">
              + {TIPOS[t].nombre}
            </button>
          ))}
          <button type="button" onClick={onEditar} className={boton}>Editar</button>
          {activo.activo && ROLES_CREAN.includes(rol) && <Link to={`/proyectos?equipo=${activo._id}`} className={boton}>Iniciar proyecto</Link>}
          {activo.activo && <button type="button" onClick={onTrasladar} className={boton}>Trasladar</button>}
          <button type="button" onClick={() => setAccion(activo.activo ? "baja" : "alta")} className={boton}>{activo.activo ? "Dar de baja" : "Volver al servicio"}</button>
          {eliminar && sinHistorial && <button type="button" onClick={() => setAccion("eliminar")} className="text-sm text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50 transition">Eliminar</button>}
        </div>
      )}

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4">
          {ficha.map(([k, v]) => (
            <div key={k} className="min-w-0"><dt className="text-xs text-gray-500">{k}</dt><dd className="text-sm font-semibold text-gray-800 mt-0.5 break-words">{v}</dd></div>
          ))}
        </dl>
        {[["Reemplaza a", activo.reemplazaA], ["Reemplazado por", activo.reemplazadoPor]].filter(([, a]) => a?.nombre).map(([n, a]) => (
          <p key={n} className="text-sm text-gray-600 mt-4">{n} <button type="button" onClick={() => onElegir(a)} className="text-blue-600 hover:underline">{a.nombre} ({a.codigo})</button></p>
        ))}
        {activo.observaciones && <p className="text-sm text-gray-600 mt-4 whitespace-pre-line">{activo.observaciones}</p>}
      </section>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex gap-6 border-b border-gray-100 mb-3 overflow-x-auto">
          {tabs.map((t) => (
            <button key={t} type="button" onClick={() => onTab(t)} aria-pressed={tab === t}
              className={`pb-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${tab === t ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
              {TABS[t]}{t === "archivos" && activo.archivos.length > 0 ? ` (${activo.archivos.length})` : ""}
            </button>
          ))}
        </div>
        {sinMant && ["historial", "planes"].includes(tab) && <ErrorCarga mensaje={`No se cargaron los documentos ni los planes. ${sinMant}`} onReintentar={() => setIntento((n) => n + 1)} />}
        {tab === "historial" && <Historial fallo={!!sinMant} activo={activo} mant={mant} />}
        {tab === "planes" && !(sinMant && !mant) && <Planes activo={activo} planes={mant?.planes} puedeAbrir={editar} />}
        {tab === "proyectos" && <Proyectos activo={activo} />}
        {tab === "contadores" && <Contadores activo={activo} onCambio={onCambio} />}
        {tab === "archivos" && <Archivos activo={activo} puedeSubir={editar} puedeEliminar={eliminar} onCambio={onCambio} />}
      </section>

      {accion === "baja" && (
        <PromptAccion titulo={`Dar de baja ${activo.nombre}`} label="Motivo" procesando={procesando} textoConfirmar="Dar de baja"
          onCancelar={() => setAccion(null)} onConfirmar={(motivo) => cambiarEstado(false, motivo)} />
      )}
      {accion === "alta" && (
        <ConfirmacionAccion mensaje={`¿Poner ${activo.nombre} otra vez en servicio?`} procesando={procesando}
          onCancelar={() => setAccion(null)} onConfirmar={() => cambiarEstado(true)} />
      )}
      {accion === "eliminar" && (
        <ConfirmacionAccion mensaje={`¿Eliminar ${activo.nombre}? No se puede deshacer.`} textoConfirmar="Eliminar" procesando={procesando}
          onCancelar={() => setAccion(null)} onConfirmar={() => enviar(`/activos/${activo._id}`, "DELETE", null, () => { avisar(`Se eliminó ${activo.nombre}.`); onEliminado(activo); })} />
      )}
    </div>
  );
}
