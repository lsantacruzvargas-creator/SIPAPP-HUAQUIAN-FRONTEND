import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getUsuario } from "../../utils/fetchAuth";
import { avisar } from "../../utils/avisar";
import { fechaHoyLima, formatearFecha, formatearFechaHora } from "../../utils/fecha";
import { api, nombreUnidad, numero } from "../../utils/mantenimiento";
import ConfirmacionAccion from "../ConfirmacionAccion";
import ErrorCarga from "../ErrorCarga";

const TITULO = "text-xs font-semibold text-gray-500 uppercase tracking-wide";

// Tareas, horas y cierre de una OT preventiva. `puedeRegistrar`: oficina o técnico asignado.
export default function TarjetaMantenimiento({ orden, puedeRegistrar, onCambio }) {
  const [m, setM] = useState(null);
  const [personal, setPersonal] = useState([]);
  const [sinPersonal, setSinPersonal] = useState("");
  const [porQuitar, setPorQuitar] = useState(null); // registro de horas
  const [hora, setHora] = useState({ personal: "", fecha: fechaHoyLima(), horas: "" });
  const [observacion, setObservacion] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const base = `/mantenimiento/ordenes/${orden._id}`;

  const cargar = useCallback(() => api(`/mantenimiento/ordenes/${orden._id}`).then((d) => { setM(d); setError(""); }).catch((e) => setError(e.message)), [orden._id]);
  useEffect(() => { cargar(); }, [cargar]);
  const cargarPersonal = useCallback(() => {
    if (!puedeRegistrar) return;
    api("/personal/lista").then((lista) => {
      setPersonal(lista);
      setSinPersonal("");
      // El técnico que entra suele registrar sus propias horas.
      const yo = lista.find((p) => p.nombre.trim().toLowerCase() === getUsuario()?.nombre?.trim().toLowerCase());
      if (yo) setHora((h) => ({ ...h, personal: h.personal || yo._id }));
    }).catch((e) => setSinPersonal(`No se cargó la lista de técnicos. ${e.message}`));
  }, [puedeRegistrar]);
  useEffect(() => { cargarPersonal(); }, [cargarPersonal]);

  const enviar = async (ruta, method, body, listo) => {
    setOcupado(true);
    try {
      const nuevo = await api(`${base}${ruta}`, method, body);
      setM(nuevo);
      onCambio({ estado: nuevo.estado, estadoGeneral: nuevo.estadoGeneral });
      listo?.();
    } catch (e) { avisar(e.message, { error: true }); }
    setOcupado(false);
  };

  if (!m) return <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-sm text-gray-500">{error ? <ErrorCarga mensaje={error} onReintentar={cargar} className="" /> : "Cargando el mantenimiento…"}</section>;
  const cerrada = m.estado === "completado";
  const editar = puedeRegistrar && !cerrada && !orden.anulado;
  const hechas = m.tareas.filter((t) => t.hecha).length;
  const totalHoras = m.horas.reduce((s, h) => s + h.horas, 0);

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 md:p-6 space-y-6" aria-label="Mantenimiento preventivo">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-800">Mantenimiento preventivo</h2>
          <p className="text-sm text-gray-600">
            {m.planCodigo} {m.planNombre}. {m.hojaCodigo} {m.hojaNombre}{m.paquete && `, ${m.paquete}`}.
            {orden.fechaEntrega && ` Programado para el ${formatearFecha(orden.fechaEntrega)}`}{m.objetivo != null && ` (${numero(m.objetivo)} ${nombreUnidad(m.unidad)})`}{orden.fechaEntrega && "."}
          </p>
          {m.activos.map((a) => <Link key={a._id} to={`/activos?empresa=${m.empresa}&nodo=${a._id}`} className="text-sm font-medium text-blue-700 hover:underline">{a.nombre} ({a.codigo})</Link>)}
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${cerrada ? "bg-green-50 text-green-700" : "bg-blue-50 text-blue-700"}`}>{cerrada ? "Con cierre técnico" : `${hechas} de ${m.tareas.length} tareas`}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-6">
        <div>
          <p className={TITULO}>Tareas</p>
          <ul className="divide-y divide-gray-100">
            {m.tareas.map((t) => (
              <li key={t._id} className="py-1">
                <label className={`flex items-start gap-3 py-2 ${editar ? "cursor-pointer" : ""}`}>
                  <input type="checkbox" checked={t.hecha} disabled={!editar || ocupado} onChange={(e) => enviar(`/tareas/${t._id}`, "PATCH", { hecha: e.target.checked })} className="mt-0.5 w-5 h-5 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm text-gray-800">{t.actividad}</span>
                    <span className="block text-xs text-gray-500">
                      {[t.minutos > 0 && `${t.minutos} min`, t.tecnicos > 1 && `${t.tecnicos} técnicos`, t.especialidad, t.hecha && `hecha por ${t.hechaPor}, ${formatearFecha(t.hechaFecha)}`].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-6">
          {m.recursos.length > 0 && (
            <div>
              <p className={TITULO}>Qué llevar</p>
              <ul className="mt-2 space-y-1 text-sm text-gray-700">{m.recursos.map((r) => <li key={r._id}>{numero(r.cantidad)} {r.unidad} {r.descripcion}</li>)}</ul>
            </div>
          )}
          <div className="space-y-3">
            <p className={TITULO}>Horas trabajadas{totalHoras > 0 && `: ${numero(totalHoras)}`}{m.costoManoObra > 0 && ` (S/ ${numero(m.costoManoObra)})`}</p>
            {m.horas.length === 0 && <p className="text-sm text-gray-500">Sin horas registradas.</p>}
            <ul className="text-sm text-gray-700 space-y-1">
              {m.horas.map((h) => (
                <li key={h._id} className="flex justify-between gap-3"><span>{h.nombre}, {formatearFecha(h.fecha)}: {numero(h.horas)} h</span>
                  {editar && (m.puedeCerrar || h.registradoPor === getUsuario()?.nombre) && <button type="button" disabled={ocupado} onClick={() => setPorQuitar(h)} aria-label={`Quitar ${h.horas} horas de ${h.nombre}`} className="text-red-600 text-xs hover:underline">Quitar</button>}
                </li>
              ))}
            </ul>
            {editar && sinPersonal && <ErrorCarga mensaje={sinPersonal} onReintentar={cargarPersonal} className="" />}
            {editar && (
              <form className="flex flex-wrap gap-2 items-end" onSubmit={(e) => { e.preventDefault(); enviar("/horas", "POST", { ...hora, horas: Number(hora.horas) }, () => { setHora({ ...hora, horas: "" }); avisar("Horas registradas."); }); }}>
                <select required aria-label="Técnico" value={hora.personal} onChange={(e) => setHora({ ...hora, personal: e.target.value })} className="input-field flex-1 min-w-40"><option value="">Técnico</option>{personal.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}</select>
                <input type="date" required aria-label="Fecha" max={fechaHoyLima()} value={hora.fecha} onChange={(e) => setHora({ ...hora, fecha: e.target.value })} className="input-field !w-40" />
                <input type="number" required min={0.25} max={24} step={0.25} placeholder="Horas" aria-label="Horas" value={hora.horas} onChange={(e) => setHora({ ...hora, horas: e.target.value })} className="input-field !w-24" />
                <button type="submit" disabled={ocupado} className="btn-secondary">Agregar</button>
              </form>
            )}
          </div>
        </div>
      </div>

      {(cerrada || (m.puedeCerrar && !orden.anulado)) && (
        <div className="border-t border-gray-100 pt-5 space-y-3">
          <p className={TITULO}>Cierre técnico</p>
          {cerrada ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-700">{m.cierre ? [m.cierre.observacion, `${m.cierre.usuario}, ${formatearFechaHora(m.cierre.fecha, { dateStyle: "short", timeStyle: "short" })}`].filter(Boolean).join(". ") : "Cerrada."}</p>
              {m.puedeCerrar && !orden.anulado && <button type="button" disabled={ocupado} onClick={() => enviar("/cierre", "DELETE")} className="btn-secondary">Reabrir</button>}
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              {m.horas.length === 0 && <p className="text-sm text-amber-700 basis-full">Todavía no hay horas registradas en esta OT.</p>}
              <label className="flex-1 min-w-60"><span className="text-xs text-gray-500 block mb-1">{hechas < m.tareas.length ? "Hay tareas sin hacer: explica por qué se cierra" : "Observación (opcional)"}</span>
                <input value={observacion} onChange={(e) => setObservacion(e.target.value)} className="input-field" /></label>
              <button type="button" disabled={ocupado || (hechas < m.tareas.length && !observacion.trim())} onClick={() => enviar("/cierre", "POST", { observacion }, () => { setObservacion(""); avisar(`${orden.numeroOT} quedó con cierre técnico.`); })} className="btn-primary">Dar cierre técnico</button>
            </div>
          )}
        </div>
      )}
      {porQuitar && (
        <ConfirmacionAccion mensaje={`¿Quitar ${numero(porQuitar.horas)} h de ${porQuitar.nombre} del ${formatearFecha(porQuitar.fecha)}?`} textoConfirmar="Quitar" procesando={ocupado}
          onCancelar={() => setPorQuitar(null)} onConfirmar={async () => { await enviar(`/horas/${porQuitar._id}`, "DELETE"); setPorQuitar(null); }} />
      )}
    </section>
  );
}
