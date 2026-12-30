import { tipoInformePorValor } from "../utils/informesTecnicos";
import { exportarInformeTecnicoExcel } from "../utils/informeTecnicoExcel";
import CuerpoInforme from "./CuerpoInforme";
import { useState } from "react";
import { exportarInformeBloquesPdf } from "../utils/informeBloquesPdf";

export default function VistaInformeTecnico({ informe, ordenTrabajo, onClose, onModificar }) {
  const def = tipoInformePorValor(informe.tipo);
  const porBloques = def?.formato === "bloques";
  const [exportando, setExportando] = useState(false);
  const [errorPdf, setErrorPdf] = useState("");
  const exportarPdf = async () => {
    setExportando(true);
    setErrorPdf("");
    try {
      await exportarInformeBloquesPdf(informe, ordenTrabajo);
    } catch {
      setErrorPdf("No se pudo generar el PDF. Inténtalo de nuevo.");
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-gray-50 flex flex-col">
      <div className="bg-white border-b border-gray-100 px-8 py-5 flex items-start justify-between shrink-0">
        <div>
          <h2 className="text-lg font-bold text-gray-800">{def?.label || "Informe Técnico"}</h2>
          <p className="text-sm text-gray-500 mt-0.5">{ordenTrabajo.codigo} — {informe.codigo}</p>
        </div>
        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl leading-none mt-1">✕</button>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6">
        <CuerpoInforme informe={informe} />
      </div>

      <div className="bg-white border-t border-gray-100 px-8 py-4 flex gap-3 shrink-0">
        <button type="button" onClick={onClose} className="text-sm border border-gray-300 px-5 py-2.5 rounded-lg hover:bg-gray-50 transition">
          ← Volver
        </button>
        {porBloques && (
          <button type="button" onClick={exportarPdf} disabled={exportando}
            className="text-sm bg-red-600 text-white px-5 py-2.5 rounded-lg hover:bg-red-700 disabled:opacity-50 transition font-medium">
            {exportando ? "Generando PDF…" : "Exportar PDF"}
          </button>
        )}
        {errorPdf && <p className="text-xs text-red-500 self-center">{errorPdf}</p>}
        {!porBloques && (
          <button type="button" onClick={() => exportarInformeTecnicoExcel(informe, ordenTrabajo)}
            className="text-sm bg-emerald-600 text-white px-5 py-2.5 rounded-lg hover:bg-emerald-700 transition font-medium">
            Exportar Excel
          </button>
        )}
        {onModificar && (
          <button type="button" onClick={onModificar} className="text-sm bg-amber-500 text-white px-5 py-2.5 rounded-lg hover:bg-amber-600 transition font-medium">
            Editar
          </button>
        )}
      </div>
    </div>
  );
}
