import { cuantos, ETAPAS, etapaDe, numeroEtapa } from "../../utils/proyectos";

const COLOR = { hecha: "bg-green-600 border-green-600 text-white", actual: "bg-blue-600 border-blue-600 text-white", falta: "bg-white border-gray-300 text-gray-500" };
const TEXTO = { hecha: "terminada", actual: "etapa actual", falta: "por hacer" };

// En la lista: puntos y "3 de 6".
export function AvanceEtapas({ actual, terminado }) {
  const n = numeroEtapa(actual);
  return (
    <span className="flex items-center gap-2 text-sm text-gray-700">
      <span aria-hidden="true" className="flex gap-1 shrink-0">
        {ETAPAS.map((e, i) => <span key={e.clave} className={`w-2 h-2 rounded-full ${terminado || i < n ? "bg-green-600" : i === n ? "bg-blue-600" : "bg-gray-300"}`} />)}
      </span>
      {terminado ? "Las 6 etapas terminadas" : `${n + 1} de ${ETAPAS.length}: ${etapaDe(actual).nombre}`}
    </span>
  );
}

// En el proyecto: tocar una etapa la muestra; la actual no cambia.
export default function RecorridoEtapas({ etapas, actual, terminado, vista, onVer }) {
  const n = numeroEtapa(actual);
  return (
    <div>
      <ol className="flex" aria-label="Etapas del proyecto">
        {ETAPAS.map((e, i) => {
          const estado = terminado || i < n ? "hecha" : i === n ? "actual" : "falta";
          const faltan = etapas.find((x) => x.clave === e.clave)?.tareas.filter((t) => t.estado === "pendiente").length || 0;
          const mirando = e.clave === vista;
          return (
            <li key={e.clave} className="flex-1 min-w-0 relative">
              {i > 0 && <span aria-hidden="true" className={`absolute top-[22px] right-1/2 w-full h-0.5 ${estado === "falta" ? "bg-gray-300" : "bg-green-600"}`} />}
              <button type="button" onClick={() => onVer(e.clave)} aria-current={mirando ? "true" : undefined}
                aria-label={`${e.nombre}, ${TEXTO[estado]}${faltan ? `, ${cuantos(faltan, "tarea pendiente", "tareas pendientes")}` : ""}`}
                className={`w-full flex flex-col items-center gap-1 px-1 py-2 rounded-lg ${mirando ? "bg-blue-50" : "hover:bg-gray-50"}`}>
                <span className={`relative z-10 w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold ${COLOR[estado]}`}>{estado === "hecha" ? "✓" : i + 1}</span>
                <span className={`hidden md:block text-xs text-center ${mirando ? "font-semibold text-blue-800" : "text-gray-600"}`}>{e.corto}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="md:hidden text-center text-sm font-semibold text-gray-800 mt-1">{etapaDe(vista).nombre}</p>
    </div>
  );
}
