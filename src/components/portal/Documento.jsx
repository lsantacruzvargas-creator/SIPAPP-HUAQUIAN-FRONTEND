import { useState } from "react";
import { formatearFecha } from "../../utils/fecha";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { TIPOS_DOCUMENTO, descarga, cargarInforme, conAviso } from "../../utils/portal";
import { money } from "../detalleShared";
import VistaInformeTecnico from "../VistaInformeTecnico";

const CHIP = {
  Programada: "bg-gray-100 text-gray-700", "En proceso": "bg-amber-50 text-amber-800",
  Terminada: "bg-green-50 text-green-700", Aprobado: "bg-green-50 text-green-700",
};
const nombres = (equipos) => (equipos.length > 3 ? `${equipos.slice(0, 3).map((e) => e.nombre).join(", ")} y ${equipos.length - 3} más` : equipos.map((e) => e.nombre).join(", "));

// Una fila de documento: qué es, en qué equipos, su estado y la única acción que tiene (ver o descargar).
export default function Documento({ doc }) {
  const [ocupado, setOcupado] = useState(false);
  const [informe, setInforme] = useState(null);
  const bajar = descarga(doc);
  const esInforme = doc.tipo === "informe";

  const actuar = async () => {
    setOcupado(true);
    await conAviso(async () => { if (esInforme) setInforme(await cargarInforme(doc._id)); else await bajar(doc); });
    setOcupado(false);
  };
  const cuando = doc.programada ? `programada para el ${formatearFecha(doc.programada)}` : formatearFecha(doc.fecha);

  return (
    <li className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 basis-60 flex-1">
        <p className="text-sm font-medium text-gray-900 break-words">{doc.titulo}</p>
        <p className="text-sm text-gray-600 break-words">
          {TIPOS_DOCUMENTO[doc.tipo][0]}{doc.preventiva ? " preventiva" : ""} {doc.numero}, {cuando}
          {esInforme && tipoInformePorValor(doc.tipoInforme) ? `. ${tipoInformePorValor(doc.tipoInforme).label}` : ""}
        </p>
        <p className="text-sm text-gray-500 break-words">{nombres(doc.equipos)}</p>
      </div>
      {doc.total > 0 && <span className="text-sm font-semibold text-gray-900 tabular-nums">{money(doc.total, doc.moneda)}</span>}
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${CHIP[doc.estado] || "bg-blue-50 text-blue-700"}`}>{doc.estado}</span>
      {(bajar || esInforme) && (
        <button type="button" onClick={actuar} disabled={ocupado} className="btn-secondary min-h-11 disabled:opacity-60" aria-label={`${esInforme ? "Ver informe" : "Descargar"} ${doc.numero}`}>
          {ocupado ? "Un momento…" : esInforme ? "Ver informe" : "Descargar"}
        </button>
      )}
      {informe && <VistaInformeTecnico informe={informe} ordenTrabajo={informe.ordenTrabajo} onClose={() => setInforme(null)} />}
    </li>
  );
}
