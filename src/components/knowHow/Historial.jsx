import { useState } from "react";
import { formatearFecha } from "../../utils/fecha";
import { getUsuario } from "../../utils/fetchAuth";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { AREAS } from "../../utils/knowHow";
import BotonEliminar from "../mantenimiento/BotonEliminar";
import ArchivosKnowHow from "./ArchivosKnowHow";
import ModalAntecedente from "./ModalAntecedente";

const Chip = ({ children, tono = "bg-gray-100 text-gray-700" }) => <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${tono}`}>{children}</span>;

function Antecedente({ a, ordena, onCambio }) {
  const [editando, setEditando] = useState(false);
  const editar = onCambio && (ordena || a.registradoPorId === getUsuario()?.id);
  return (
    <li className="px-4 py-3 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-gray-800">{a.titulo}</span><Chip>Antecedente</Chip>
        {editar && <span className="ml-auto flex gap-3">
          <button type="button" onClick={() => setEditando(true)} className="text-sm text-blue-600 hover:underline">Editar</button>
          <BotonEliminar que={`el antecedente ${a.titulo}`} ruta={`/know-how/antecedentes/${a._id}`} onListo={onCambio} />
        </span>}
      </div>
      <p className="text-xs text-gray-500">{[a.fecha ? formatearFecha(a.fecha) : "Sin fecha", AREAS[a.area], a.numeroOT && `OT ${a.numeroOT} (escrita)`, a.registradoPor && `lo cargó ${a.registradoPor}`].filter(Boolean).join(" · ")}</p>
      {a.descripcion && <p className="text-sm text-gray-700 whitespace-pre-line break-words">{a.descripcion}</p>}
      {(a.archivos.length > 0 || editar) && <ArchivosKnowHow archivos={a.archivos} ruta={`/know-how/antecedentes/${a._id}`} editar={editar} onCambio={onCambio} />}
      {editando && <ModalAntecedente antecedente={a} onClose={() => setEditando(false)} onGuardado={() => { setEditando(false); onCambio(); }} />}
    </li>
  );
}

// Informes y antecedentes de un equipo, del más reciente al más antiguo. Sin `onCambio` los antecedentes son de solo lectura.
export default function Historial({ informes, antecedentes, ordena, onVer, onCambio }) {
  const filas = [...informes.map((i) => ({ ...i, informe: true })), ...antecedentes].sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0));
  return (
    <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
      {filas.map((f) => (f.informe ? (
        <li key={f._id}>
          <button type="button" onClick={() => onVer(f)} className="w-full text-left px-4 py-3 hover:bg-gray-50 space-y-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-blue-700">{tipoInformePorValor(f.tipo)?.label || f.tipo}</span>
              {!f.aprobado && <Chip tono="bg-amber-50 text-amber-700">Por aprobar</Chip>}
              {f.compartido > 1 && <Chip>OT con {f.compartido} equipos</Chip>}
            </span>
            <span className="block text-sm text-gray-700 break-words">{f.orden.titulo}</span>
            <span className="block text-xs text-gray-500">{[formatearFecha(f.fecha), f.codigo, `OT ${f.orden.numero}`, f.hechoPor].filter(Boolean).join(" · ")}</span>
          </button>
        </li>
      ) : <Antecedente key={f._id} a={f} ordena={ordena} onCambio={onCambio} />))}
    </ul>
  );
}
