import { TIPOS_INFORME } from "../utils/informesTecnicos";

const ICONOS = {
  suministro: "📦",
  soporte: "🛠️",
  diagnostico_equipo: "🔍",
  diagnostico_servomotor: "⚙️",
  tarjetas: "🔌",
  pc: "🖥️",
  panel: "🖲️",
  adicional: "📎",
  plc: "🧠",
  arrancador: "🚀",
  variador_reparacion: "🔧",
  ups: "🔋",
  servomotor: "⚡",
  equipo_general: "🧰",
  mantenimiento_variador: "🛠️",
  servomotor_completo: "⚡",
  arrancador_bloques: "🚀",
  variador_completo: "🔧",
  ups_bloques: "🔋",
  panel_bloques: "🖲️",
  pc_bloques: "🖥️",
  plc_bloques: "🧠",
  reformado: "♻️",
  tarjeta_bloques: "🔌",
  evaluacion: "🔍",
  soporte_planta: "🛠️",
};

// Los tipos por bloques (tablas dibujadas, exportan a PDF) conviven con los
// clásicos de la plantilla Excel: se listan aparte para no confundir dos
// "Informe de PLC" de formato distinto.
const GRUPOS = [
  { titulo: "Nuevo formato (por bloques, PDF)", tipos: TIPOS_INFORME.filter((t) => t.formato === "bloques") },
  { titulo: "Formato anterior (Excel)", tipos: TIPOS_INFORME.filter((t) => t.formato !== "bloques") },
];

// Primer paso del flujo "+ Crear informe": elegir uno de los tipos antes
// de abrir FormInformeTecnico con las secciones correspondientes.
export default function ModalSeleccionarTipoInforme({ onSeleccionar, onClose }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <h3 className="font-semibold text-gray-800">Nuevo Informe Técnico</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
        </div>
        <div className="p-6 overflow-y-auto">
          <p className="text-xs text-gray-500 mb-3">Selecciona el tipo de informe a generar:</p>
          {GRUPOS.map((g) => (
          <div key={g.titulo} className="mb-5 last:mb-0">
          <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">{g.titulo}</p>
          <div className="grid grid-cols-2 gap-2">
            {g.tipos.map((t) => (
              <button
                key={t.valor}
                type="button"
                onClick={() => onSeleccionar(t.valor)}
                className="w-full flex items-center gap-3 text-left px-4 py-3 rounded-xl border border-gray-200 hover:border-amber-300 hover:bg-amber-50/50 transition"
              >
                <span className="text-2xl shrink-0">{ICONOS[t.valor] || "📄"}</span>
                <span className="text-sm font-medium text-gray-800">{t.label}</span>
              </button>
            ))}
          </div>
          </div>
          ))}
        </div>
      </div>
    </div>
  );
}
