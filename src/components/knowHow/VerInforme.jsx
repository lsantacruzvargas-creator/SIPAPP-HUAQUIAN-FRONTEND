import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { getUsuario } from "../../utils/fetchAuth";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { abreOT } from "../../utils/knowHow";
import { useCarga } from "../../utils/useCarga";
import { useEscapeSuelto } from "../../utils/useEscapeSuelto";
import CuerpoInforme from "../CuerpoInforme";
import ErrorCarga from "../ErrorCarga";

// Un informe anterior, en solo lectura. `item`: su resumen en el historial.
export default function VerInforme({ item, equipo, onClose, onRepetir, onProponer }) {
  const { datos: informe, error, reintentar } = useCarga(`/know-how/informes/${item._id}`);
  const volver = useRef(null);
  const ventana = useEscapeSuelto(onClose);
  useEffect(() => { volver.current.focus(); }, []);
  return (
    <div className="fixed inset-0 z-[60] bg-gray-50 flex flex-col" ref={ventana} role="dialog" aria-modal="true" aria-label={`Informe ${item.codigo}`}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="bg-white border-b border-gray-200 px-4 md:px-8 py-4 flex items-start justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-gray-800">{tipoInformePorValor(item.tipo)?.label || "Informe técnico"}</h2>
          <p className="text-sm text-gray-600 break-words">
            {item.codigo} · {equipo} · {abreOT(getUsuario()?.rol) ? <Link to={`/ordenes-trabajo?ot=${item.orden._id}`} className="text-blue-600 hover:underline">OT {item.orden.numero}</Link> : `OT ${item.orden.numero}`}
            {!item.aprobado && (item.enCurso ? " · en curso, todavía se está llenando" : " · por aprobar")}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 shrink-0">
          {onProponer && item.aprobado && <button type="button" onClick={() => onProponer(item)} className="btn-secondary">Proponer como procedimiento</button>}
          {onRepetir && !item.enCurso && <button type="button" onClick={() => onRepetir(item)} className="btn-primary">Repetir procedimiento</button>}
          <button type="button" ref={volver} onClick={onClose} className="btn-secondary">Cerrar</button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
        {error && <ErrorCarga mensaje={error} onReintentar={reintentar} />}
        {!informe && !error && <p className="text-sm text-gray-500">Cargando…</p>}
        {informe && <CuerpoInforme informe={informe} />}
      </div>
    </div>
  );
}
