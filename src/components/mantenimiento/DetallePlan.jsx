import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fechaHoyLima } from "../../utils/fecha";
import { nombreEmpresa } from "../../utils/activos";
import { avisar } from "../../utils/avisar";
import { api, cuandoToca, fechaYMD, frecuencia, nombreUnidad, numero } from "../../utils/mantenimiento";
import { usePaginacion } from "../../utils/usePaginacion";
import ConfirmacionAccion from "../ConfirmacionAccion";
import ErrorCarga from "../ErrorCarga";
import Paginacion from "../Paginacion";
import PromptAccion from "../PromptAccion";
import { EstadoActivo } from "./Listado";
import Modal, { Campo } from "./Modal";

// Fecha propuesta al generar: la del próximo ciclo pendiente, para que siempre cree algo.
const fechaPropuesta = (plan) => plan.ciclos.filter((c) => !c.orden && !c.omitida && !c.suprimida && !c.superada).map((c) => c.fecha).sort()[0] || fechaHoyLima();

// Qué se muestra de un ciclo: [texto, color].
const estadoCiclo = (c) => {
  if (c.orden?.anulado) return ["OT anulada", "bg-red-50 text-red-700"];
  if (c.orden) return c.orden.estado === "completado" ? ["Hecho", "bg-green-50 text-green-700"] : [`OT ${c.orden.estado}`, "bg-blue-50 text-blue-700"];
  if (c.omitida) return ["Omitido", "bg-gray-100 text-gray-600"];
  if (c.superada) return ["Sin OT", "bg-gray-100 text-gray-600"];
  if (c.toca) return ["Toca ahora", "bg-amber-50 text-amber-700"];
  return ["Programado", "bg-gray-100 text-gray-600"];
};

export default function DetallePlan({ id, onVolver, onEditar }) {
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");
  const navegar = useNavigate();
  const [accion, setAccion] = useState(null); // { tipo: "omitir" | "generar" | "eliminar", ciclo }
  const [hasta, setHasta] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [equipo, setEquipo] = useState("");

  const cargar = useCallback(() => api(`/mantenimiento/planes/${id}`).then((d) => { setPlan(d); setError(""); }).catch((e) => setError(e.message)), [id]);
  useEffect(() => { cargar(); }, [cargar]);

  const hoy = fechaHoyLima();
  // Atrás solo interesa lo que dejó rastro; los ciclos tapados por otro paquete no se hacen.
  const ciclos = (plan?.ciclos || []).filter((c) => !c.suprimida && (!equipo || c.posicion === equipo) && (c.orden || c.omitida || !c.superada || c.fecha >= hoy));
  const pag = usePaginacion(ciclos);

  const hacer = async (fn) => {
    setOcupado(true);
    try { await fn(); } catch (e) { avisar(e.message, { error: true }); }
    setOcupado(false);
    setAccion(null);
  };
  const avisarCreadas = (creadas, resto = "") => {
    const [ot] = creadas;
    avisar([creadas.length === 0 ? "No había OT por crear en ese período." : creadas.length === 1 ? `Se creó la OT ${ot.numeroOT}.` : `Se crearon ${creadas.length} OT.`, resto].filter(Boolean).join(" "),
      creadas.length === 1 ? { accion: { texto: "Abrir", hacer: () => navegar(`/ordenes-trabajo?ot=${ot._id}`) } } : {});
  };
  const generarUno = (c) => hacer(async () => {
    const r = await api(`/mantenimiento/planes/${id}/generar`, "POST", { clave: c.clave });
    setPlan(r.plan);
    avisarCreadas(r.creadas);
  });
  const generarHasta = async () => {
    const r = await api(`/mantenimiento/planes/${id}/generar`, "POST", { hasta });
    setPlan(r.plan);
    setAccion(null);
    const motivos = [...new Set(r.bloqueadas.map((b) => b.motivo))];
    avisarCreadas(r.creadas, r.bloqueadas.length > 0 && `${r.bloqueadas.length} no se ${r.bloqueadas.length === 1 ? "creó" : "crearon"}: ${motivos.slice(0, 3).join(" ")}`);
  };
  const omitir = (c, omitirlo, motivo) => hacer(async () => {
    setPlan(await api(`/mantenimiento/planes/${id}/omitir`, "PATCH", { clave: c.clave, omitir: omitirlo, motivo }));
    avisar(omitirlo ? "Mantenimiento omitido." : "Mantenimiento reactivado.");
  });
  const cambiarActivo = () => hacer(async () => {
    setPlan(await api(`/mantenimiento/planes/${id}`, "PUT", { activo: !plan.activo }));
    avisar(plan.activo ? `${plan.codigo} desactivado: ya no crea OT.` : `${plan.codigo} activado.`);
  });

  if (!plan) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onVolver} className="text-sm text-blue-600 hover:underline">← Planes preventivos</button>
        {error ? <ErrorCarga mensaje={error} onReintentar={cargar} /> : <p className="text-sm p-3 text-gray-500">Cargando…</p>}
      </div>
    );
  }
  // Lo mismo que elige el servidor al generar. El calendario llega a 12 meses: más allá puede haber más.
  const porCrear = plan.ciclos.filter((c) => !c.orden && !c.omitida && !c.suprimida && !c.superada && (c.toca || (plan.dimension === "tiempo" && c.fecha <= hasta))).length;
  const masAlla = plan.dimension === "tiempo" && hasta > `${Number(hoy.slice(0, 4)) + 1}${hoy.slice(4)}`;
  const nombrePlanta = (a) => plan.empresa?.plantas?.find((p) => p._id === a.planta)?.nombre || "";
  const posicion = new Map(plan.posiciones.map((p) => [p._id, p]));
  const unidad = plan.paquetes[0].unidad;
  const boton = "text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition disabled:opacity-50";

  return (
    <div className="space-y-5">
      <button type="button" onClick={onVolver} className="text-sm text-blue-600 hover:underline">← Planes preventivos</button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-gray-500">{plan.codigo}, {nombreEmpresa(plan.empresa)}</p>
          <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-bold text-gray-900">{plan.nombre}</h2><EstadoActivo activo={plan.activo} /></div>
          <p className="text-sm text-gray-600 mt-1">
            {plan.estrategia ? `${plan.estrategia.nombre}. ${plan.paquetes.map((p) => `${p.nombre}: ${frecuencia(p).toLowerCase()}`).join(", ")}.` : `${frecuencia(plan.paquetes[0])}.`}
            {" "}{plan.generacionAutomatica ? `Las OT se crean solas${plan.anticipacion ? ` ${numero(plan.anticipacion)} ${plan.dimension === "tiempo" ? "días" : nombreUnidad(unidad)} antes` : ""}.` : "Las OT se crean a mano."}
            {plan.sujetoACierre && " Espera el cierre de la OT anterior."}{plan.fechaFin && ` Termina el ${fechaYMD(plan.fechaFin)}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.activo && <button type="button" onClick={() => { setHasta(fechaPropuesta(plan)); setAccion({ tipo: "generar" }); }} className="btn-primary">Generar OT</button>}
          <button type="button" onClick={() => onEditar(plan, setPlan)} className={boton}>Editar</button>
          <button type="button" disabled={ocupado} onClick={cambiarActivo} className={boton}>{plan.activo ? "Desactivar" : "Activar"}</button>
          {!plan.tieneOrdenes && <button type="button" onClick={() => setAccion({ tipo: "eliminar" })} className="text-sm text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50">Eliminar</button>}
        </div>
      </div>

      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-2">Equipos</h3>
        <ul className="divide-y divide-gray-100">
          {plan.posiciones.map((p) => (
            <li key={p._id} className="py-2.5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm">
              {p.activo ? <Link to={`/activos?empresa=${plan.empresa._id}&nodo=${p.activo._id}`} className="font-medium text-blue-700 hover:underline">{p.activo.nombre} <span className="font-mono text-xs text-gray-500">{p.activo.codigo}</span></Link> : <span>Equipo eliminado</span>}
              <span className="text-gray-600">
                {[p.activo && nombrePlanta(p.activo), p.hojaRuta && `${p.hojaRuta.codigo} ${p.hojaRuta.nombre}`, p.uso && `contador en ${numero(p.uso.actual)} ${nombreUnidad(unidad)}`].filter(Boolean).join(", ")}
                {p.activo && !p.activo.activo && <span className="text-red-600">. Dado de baja: no genera OT</span>}
                {p.hojaRuta && !p.hojaRuta.activo && <span className="text-red-600">. Hoja desactivada: no genera OT</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-5 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-sm font-semibold text-gray-800">Calendario</h3><p className="text-xs text-gray-500">{plan.dimension === "tiempo" ? "Lo generado y lo que viene en los próximos 12 meses." : "Lo generado y el siguiente ciclo. La fecha es aproximada, según el uso registrado."}</p></div>
          {plan.posiciones.length > 1 && (
            <select value={equipo} onChange={(e) => setEquipo(e.target.value)} aria-label="Filtrar por equipo" className="input-field sm:w-56">
              <option value="">Todos los equipos</option>{plan.posiciones.map((p) => <option key={p._id} value={p._id}>{p.activo?.nombre} {p.activo?.codigo}</option>)}
            </select>
          )}
        </div>
        {ciclos.length === 0 && <p className="px-5 pb-6 text-sm text-gray-500">No hay ciclos en este período.</p>}
        <ul className="divide-y divide-gray-100 border-t border-gray-100">
          {pag.visibles.map((c) => {
            const [texto, color] = estadoCiclo(c);
            return (
              <li key={c.clave} className="px-5 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="font-medium text-gray-800 sm:w-44">{cuandoToca(c, unidad)}</span>
                <span className="text-gray-700 flex-1 min-w-40">{posicion.get(c.posicion)?.activo?.nombre}{c.paqueteNombre && `, ${c.paqueteNombre}`}{c.omitida && <span className="block text-xs text-gray-500">Motivo: {c.motivoOmitida}</span>}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${color}`}>{texto}</span>
                <span className="sm:w-44 flex justify-end gap-4">
                  {c.orden && <Link to={`/ordenes-trabajo?ot=${c.orden._id}`} className="text-blue-700 font-medium hover:underline">{c.orden.numeroOT}</Link>}
                  {!c.orden && plan.activo && !c.omitida && <><button type="button" disabled={ocupado} onClick={() => generarUno(c)} className="text-blue-700 hover:underline">Crear OT</button><button type="button" onClick={() => setAccion({ tipo: "omitir", ciclo: c })} className="text-gray-600 hover:underline">Omitir</button></>}
                  {!c.orden && c.omitida && <button type="button" disabled={ocupado} onClick={() => omitir(c, false)} className="text-blue-700 hover:underline">Reactivar</button>}
                </span>
              </li>
            );
          })}
        </ul>
        <Paginacion {...pag} />
      </section>

      {accion?.tipo === "omitir" && <PromptAccion titulo={`Omitir el mantenimiento de ${posicion.get(accion.ciclo.posicion)?.activo?.nombre}: ${cuandoToca(accion.ciclo, unidad)}`} procesando={ocupado} textoConfirmar="Omitir" onCancelar={() => setAccion(null)} onConfirmar={(motivo) => omitir(accion.ciclo, true, motivo)} />}
      {accion?.tipo === "eliminar" && <ConfirmacionAccion mensaje={`¿Eliminar el plan ${plan.codigo}? No se puede deshacer.`} textoConfirmar="Eliminar" procesando={ocupado} onCancelar={() => setAccion(null)} onConfirmar={() => hacer(async () => { await api(`/mantenimiento/planes/${id}`, "DELETE"); avisar(`Se eliminó el plan ${plan.codigo}.`); onVolver(); })} />}
      {accion?.tipo === "generar" && (
        <Modal ancho="max-w-md" titulo="Generar OT" textoGuardar="Generar" detalle={plan.dimension === "tiempo" ? "Crea ahora las OT de todos los equipos hasta la fecha que elijas." : "Crea las OT de los equipos que ya llegaron a su lectura."} onClose={() => setAccion(null)} onGuardar={generarHasta}>
          {plan.dimension === "tiempo" ? <Campo label="Hasta"><input type="date" required autoFocus value={hasta} onChange={(e) => setHasta(e.target.value)} className="input-field" /></Campo> : <p className="text-sm text-gray-600">Los demás se crearán cuando se registre la lectura que corresponde.</p>}
          <p role="status" className="text-sm font-medium text-gray-800">
            {porCrear === 0 ? "No hay OT por crear" : porCrear === 1 ? "Se creará 1 OT" : `Se crearán hasta ${porCrear} OT`}{masAlla ? " en los próximos 12 meses, y puede haber más después." : "."}
            {plan.sujetoACierre && porCrear > 0 && " Las que esperan el cierre de una anterior no se crean todavía."}
          </p>
        </Modal>
      )}
    </div>
  );
}
