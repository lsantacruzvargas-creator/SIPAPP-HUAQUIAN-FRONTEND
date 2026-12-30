import { useEffect, useRef, useState } from "react";
import { formatearFecha } from "../../utils/fecha";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { nombreEquipo } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useCarga } from "../../utils/useCarga";
import { useEscapeSuelto } from "../../utils/useEscapeSuelto";
import ErrorCarga from "../ErrorCarga";

// Otro informe del equipo o de su modelo para mirar al lado. Lo que se está llenando no cambia.
export default function ElegirGuia({ equipo, actual, plantilla, onClose, onElegir }) {
  const { datos, error, reintentar } = useCarga(`/know-how/equipos/${equipo._id}/historial`);
  const [abriendo, setAbriendo] = useState(false);
  const [fallo, setFallo] = useState("");
  const cerrar = useRef(null);
  const ventana = useEscapeSuelto(onClose);
  useEffect(() => { cerrar.current.focus(); }, []);
  const grupos = datos && [{ _id: "propio", nombre: "Este equipo", informes: datos.informes }, ...datos.mismoModelo.map((g) => ({ ...g, nombre: nombreEquipo(g) }))]
    .map((g) => ({ ...g, informes: g.informes.filter((i) => !i.enCurso) })).filter((g) => g.informes.length);
  const elegir = async (id) => {
    setAbriendo(true);
    setFallo("");
    try { onElegir(await api(`/know-how/informes/${id}`)); } catch (e) { setFallo(e.message); setAbriendo(false); }
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Cambiar guía" ref={ventana}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[85vh]">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-gray-100">
          <div><h3 className="font-semibold text-gray-800">Cambiar guía</h3><p className="text-xs text-gray-500 mt-0.5">Lo que ya escribiste en tu trabajo se queda como está.</p></div>
          <button type="button" ref={cerrar} onClick={onClose} className="btn-secondary">Cerrar</button>
        </div>
        <div className="overflow-y-auto p-4 space-y-4">
          {error && <ErrorCarga mensaje={error} onReintentar={reintentar} className="" />}
          {fallo && <p role="alert" className="text-sm text-red-600">{fallo}</p>}
          {!datos && !error && <p className="text-sm text-gray-500">Cargando…</p>}
          {plantilla && <button type="button" disabled={actual === plantilla._id} onClick={() => onElegir(plantilla)} className="w-full text-left border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-blue-700 hover:bg-gray-50 disabled:opacity-60">Los pasos de {plantilla.nombre}{actual === plantilla._id && " (lo que estás viendo)"}</button>}
          {grupos?.map((g) => (
            <section key={g._id}>
              <h4 className="text-xs font-semibold text-gray-500 mb-1">{g.nombre}</h4>
              <ul className="border border-gray-200 rounded-lg divide-y divide-gray-100">{g.informes.map((i) => (
                <li key={i._id}><button type="button" disabled={abriendo || i._id === actual} onClick={() => elegir(i._id)} className="w-full text-left px-3 py-2.5 hover:bg-gray-50 disabled:opacity-60">
                  <span className="block text-sm text-blue-700">{tipoInformePorValor(i.tipo)?.label || i.tipo}{i._id === actual && " (el que estás viendo)"}</span>
                  <span className="block text-xs text-gray-500">{[formatearFecha(i.fecha), i.codigo, i.orden.titulo].join(" · ")}</span>
                </button></li>
              ))}</ul>
            </section>
          ))}
          {grupos?.length === 0 && <p className="text-sm text-gray-600">No hay otros informes de este modelo.</p>}
        </div>
      </div>
    </div>
  );
}
