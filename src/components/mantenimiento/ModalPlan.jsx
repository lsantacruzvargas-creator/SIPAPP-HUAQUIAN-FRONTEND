import { useState } from "react";
import { fechaHoyLima } from "../../utils/fecha";
import { nombreEmpresa } from "../../utils/activos";
import { api, UNIDADES, frecuencia, nombreUnidad } from "../../utils/mantenimiento";
import SelectorActivos from "../SelectorActivos";
import Modal, { Campo } from "./Modal";

const UNIDADES_JUNTAS = { ...UNIDADES.tiempo, ...UNIDADES.contador };

// Con `plan.tieneOrdenes` solo se cambian los ajustes: el servidor fija frecuencia y equipos.
export default function ModalPlan({ plan, empresas, hojas, estrategias, onClose, onListo }) {
  const [f, setF] = useState(() => ({
    nombre: plan?.nombre || "", empresa: plan?.empresa._id || "", tipo: plan?.estrategia ? "estrategia" : "frecuencia", estrategia: plan?.estrategia?._id || "",
    valor: plan && !plan.estrategia ? plan.paquetes[0].valor : 1, unidad: plan && !plan.estrategia ? plan.paquetes[0].unidad : "meses",
    fechaInicio: plan?.fechaInicio || fechaHoyLima(), fechaFin: plan?.fechaFin || "", anticipacion: plan?.anticipacion ?? 0,
    generacionAutomatica: plan?.generacionAutomatica ?? true, sujetoACierre: plan?.sujetoACierre ?? false,
    posiciones: (plan?.posiciones || []).filter((p) => p.activo).map((p) => ({ activo: p.activo, hojaRuta: p.hojaRuta?._id || "", ultimaLectura: p.uso ? Math.max(0, p.uso.actual - (p.uso.total - p.base)) : "" })),
  }));
  const [eligiendo, setEligiendo] = useState(false);
  const fijo = !!plan?.tieneOrdenes;
  const empresa = empresas.find((e) => e._id === f.empresa);
  const estrategia = estrategias.find((e) => e._id === f.estrategia);
  const unidad = f.tipo === "frecuencia" ? f.unidad : estrategia?.paquetes[0]?.unidad;
  const porContador = !!UNIDADES.contador[unidad];
  const cambiar = (campo) => (e) => setF({ ...f, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  // Una hoja atada a una estrategia solo sirve para planes con esa estrategia.
  const hojasPosibles = hojas.filter((h) => h.activo && (!h.estrategia || (f.tipo === "estrategia" && h.estrategia._id === f.estrategia)));
  const cambiarPos = (i, cambio) => setF({ ...f, posiciones: f.posiciones.map((p, j) => (i === j ? { ...p, ...cambio } : p)) });

  const guardar = async () => {
    const ajustes = { nombre: f.nombre, anticipacion: Number(f.anticipacion) || 0, generacionAutomatica: f.generacionAutomatica, sujetoACierre: f.sujetoACierre, fechaFin: f.fechaFin || null };
    const programacion = fijo ? {} : {
      empresa: f.empresa, fechaInicio: f.fechaInicio, estrategia: f.tipo === "estrategia" ? f.estrategia || "falta" : null,
      frecuencia: { valor: Number(f.valor), unidad: f.unidad },
      posiciones: f.posiciones.map((p) => ({ activo: p.activo._id, hojaRuta: p.hojaRuta, ...(porContador ? { ultimaLectura: p.ultimaLectura } : {}) })),
    };
    if (!fijo && f.posiciones.length === 0) throw new Error("Agrega al menos un equipo.");
    onListo(await api(plan ? `/mantenimiento/planes/${plan._id}` : "/mantenimiento/planes", plan ? "PUT" : "POST", { ...ajustes, ...programacion }));
  };

  return (
    <>
      <Modal valores={f} ancho="max-w-3xl" titulo={plan ? `Editar ${plan.codigo}` : "Nuevo plan preventivo"} onClose={onClose} onGuardar={guardar}
        detalle={fijo ? "Este plan ya generó OT: su frecuencia y sus equipos no cambian. Para otra programación, desactívalo y crea uno nuevo." : "A qué equipos se les hace, con qué hoja de ruta y cada cuánto."}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Campo label="Nombre"><input autoFocus required maxLength={160} value={f.nombre} onChange={cambiar("nombre")} className="input-field" /></Campo>
          <Campo label="Empresa" ayuda={!plan && f.posiciones.length > 0 && "Para cambiarla, primero quita los equipos."}>
            <select required disabled={!!plan || f.posiciones.length > 0} value={f.empresa} onChange={cambiar("empresa")} className="input-field">
              <option value="">Elige una empresa</option>
              {empresas.map((e) => <option key={e._id} value={e._id}>{nombreEmpresa(e)}</option>)}
            </select>
          </Campo>
        </div>

        {!fijo && (
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-gray-800 mb-2">Cada cuánto</legend>
            <div className="flex flex-wrap gap-5 text-sm text-gray-700">
              <label className="flex items-center gap-2"><input type="radio" name="tipo" checked={f.tipo === "frecuencia"} onChange={() => setF({ ...f, tipo: "frecuencia" })} />Una sola frecuencia</label>
              <label className="flex items-center gap-2"><input type="radio" name="tipo" checked={f.tipo === "estrategia"} onChange={() => setF({ ...f, tipo: "estrategia" })} />Una estrategia con varios paquetes</label>
            </div>
            {f.tipo === "frecuencia" ? (
              <div className="grid grid-cols-2 gap-4 sm:max-w-xs">
                <Campo label="Cada"><input type="number" required min={1} step={1} value={f.valor} onChange={cambiar("valor")} className="input-field" /></Campo>
                <Campo label="Unidad">
                  <select value={f.unidad} onChange={cambiar("unidad")} className="input-field">{Object.entries(UNIDADES_JUNTAS).map(([k, [, n]]) => <option key={k} value={k}>{n}</option>)}</select>
                </Campo>
              </div>
            ) : (
              <Campo label="Estrategia" ayuda={estrategia && estrategia.paquetes.map((p) => `${p.nombre}: ${frecuencia(p).toLowerCase()}`).join(". ")}>
                <select required value={f.estrategia} onChange={cambiar("estrategia")} className="input-field">
                  <option value="">Elige una estrategia</option>
                  {estrategias.filter((e) => e.activo).map((e) => <option key={e._id} value={e._id}>{e.codigo} {e.nombre}</option>)}
                </select>
              </Campo>
            )}
          </fieldset>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {!fijo && <Campo label={porContador ? "Vigente desde" : "Último mantenimiento o inicio"} ayuda={porContador ? "" : "El primer ciclo se cuenta desde esta fecha."}><input type="date" required value={f.fechaInicio} onChange={cambiar("fechaInicio")} className="input-field" /></Campo>}
          <Campo label="Fin (opcional)"><input type="date" value={f.fechaFin} onChange={cambiar("fechaFin")} className="input-field" /></Campo>
          <Campo label={`Crear la OT antes (${porContador ? nombreUnidad(unidad) : "días"})`}><input type="number" min={0} value={f.anticipacion} onChange={cambiar("anticipacion")} className="input-field" /></Campo>
        </div>

        {!fijo && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-gray-800">Equipos</p>
              <button type="button" disabled={!empresa} onClick={() => setEligiendo(true)} className="btn-secondary disabled:opacity-50">Elegir del árbol</button>
            </div>
            {f.posiciones.length === 0 && <p className="text-sm text-gray-500">{empresa ? "Elige uno o varios. Cada uno tendrá su propia OT." : "Primero elige la empresa."}</p>}
            {f.posiciones.length > 0 && hojasPosibles.length === 0 && (
              <p role="alert" className="text-sm text-red-600">No hay hojas de ruta activas para esta programación. Crea una en Hojas de ruta y vuelve aquí.</p>
            )}
            {f.posiciones.map((p, i) => (
              <div key={p.activo._id} className="border border-gray-200 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                <div className="sm:col-span-2 min-w-0"><p className="text-sm font-semibold text-gray-800">{p.activo.nombre}</p><p className="text-xs text-gray-500 font-mono">{p.activo.codigo}</p></div>
                <Campo label="Hoja de ruta" ancho={porContador ? "sm:col-span-2" : "sm:col-span-3"}>
                  <select required value={hojasPosibles.some((h) => h._id === p.hojaRuta) ? p.hojaRuta : ""} onChange={(e) => cambiarPos(i, { hojaRuta: e.target.value })} className="input-field">
                    <option value="">Elige una hoja</option>
                    {hojasPosibles.map((h) => <option key={h._id} value={h._id}>{h.codigo} {h.nombre}</option>)}
                  </select>
                </Campo>
                {porContador && <Campo label="Lectura del último"><input type="number" min={0} step="any" placeholder="La actual" value={p.ultimaLectura} onChange={(e) => cambiarPos(i, { ultimaLectura: e.target.value })} className="input-field" /></Campo>}
                <button type="button" onClick={() => setF({ ...f, posiciones: f.posiciones.filter((_, j) => j !== i) })} aria-label={`Quitar ${p.activo.nombre}`} className="text-sm text-red-600 py-2 text-left sm:text-center">Quitar</button>
              </div>
            ))}
            {f.posiciones.length > 1 && f.posiciones[0].hojaRuta && f.posiciones.some((p) => p.hojaRuta !== f.posiciones[0].hojaRuta) && (
              <button type="button" onClick={() => setF({ ...f, posiciones: f.posiciones.map((p) => ({ ...p, hojaRuta: f.posiciones[0].hojaRuta })) })} className="text-sm text-blue-600 hover:underline">Usar la hoja del primero en todos</button>
            )}
          </section>
        )}

        <div className="space-y-2 text-sm text-gray-700">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.generacionAutomatica} onChange={cambiar("generacionAutomatica")} />Crear las OT solas cuando toquen</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.sujetoACierre} onChange={cambiar("sujetoACierre")} />No crear la siguiente OT de un equipo hasta que se cierre la anterior</label>
        </div>
      </Modal>
      {eligiendo && (
        <SelectorActivos empresa={empresa} elegidos={f.posiciones.map((p) => p.activo._id)} onClose={() => setEligiendo(false)}
          onListo={(activos) => {
            const previa = new Map(f.posiciones.map((p) => [p.activo._id, p]));
            const comun = f.posiciones[0]?.hojaRuta || (hojasPosibles.length === 1 ? hojasPosibles[0]._id : "");
            setF({ ...f, posiciones: activos.map((a) => previa.get(a._id) || { activo: a, hojaRuta: comun, ultimaLectura: "" }) });
            setEligiendo(false);
          }} />
      )}
    </>
  );
}
